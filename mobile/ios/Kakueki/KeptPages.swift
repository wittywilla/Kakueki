import UIKit
import WebKit

/// A copy of Kakueki's own files, so it opens when the server can't be reached. Android's WebView does this with the web app's service worker, but
/// WebKit only gives those to sites named in advance. Lessons, progress and unsent answers are kept by the web app itself, as they are in a browser.
final class KeptPages: NSObject, WKURLSchemeHandler {
    static let scheme = "kakueki-kept"
    private static let types = ["html": "text/html", "js": "text/javascript", "css": "text/css", "svg": "image/svg+xml", "png": "image/png", "mp3": "audio/mpeg", "webmanifest": "application/manifest+json"]
    // Pictures and files that the scripts ask for by a full path come from the copy too.
    private static let helper = """
        (() => { const kept = u => { u = new URL(u, location.href); return u.origin === location.origin && !u.pathname.startsWith('/api/') ? '\(scheme)://files' + u.pathname : null; }, ask = fetch;
        addEventListener('error', e => { const i = e.target, u = i.tagName === 'IMG' && kept(i.src); if (u) i.src = u; }, true);
        window.fetch = (what, how) => ask((typeof what === 'string' && kept(what)) || what, how); })()
        """
    private let server: Server
    private let folder = URL.applicationSupportDirectory.appending(path: "kept", directoryHint: .isDirectory)
    private var mark: URL { folder.appending(path: "server.txt") }

    init(server: Server) { self.server = server }

    /// The start page, with its scripts and styles coming from the copy. Nil if there's no copy of this server.
    func page() -> String? {
        guard (try? String(contentsOf: mark, encoding: .utf8)) == server.url.absoluteString, let html = try? String(contentsOf: folder.appending(path: "index.html"), encoding: .utf8) else { return nil }
        return html.replacing("href=\"/", with: "href=\"\(Self.scheme)://files/").replacing("src=\"/", with: "src=\"\(Self.scheme)://files/").replacing("<head>", with: "<head><script>\(Self.helper)</script>", maxReplacements: 1)
    }

    /// Fetches the files again if the web app has changed, or once a day. The list is the one its service worker uses.
    func refresh() async {
        let session = URLSession(configuration: .ephemeral), old = try? String(contentsOf: folder.appending(path: "sw.js"), encoding: .utf8)
        defer { session.finishTasksAndInvalidate() }
        guard let worker = await Self.get(server.url.appending(path: "sw.js"), session).map({ String(decoding: $0, as: UTF8.self) }) else { return }
        let age = (try? mark.resourceValues(forKeys: [.contentModificationDateKey]).contentModificationDate).map { -$0.timeIntervalSinceNow } ?? .infinity
        if old == worker, age < 86_400, page() != nil { return }
        let paths = Self.files(in: worker)
        guard !paths.isEmpty else { return }

        let manager = FileManager.default, fresh = manager.temporaryDirectory.appending(path: UUID().uuidString, directoryHint: .isDirectory), home = server.url
        defer { try? manager.removeItem(at: fresh) }
        do {
            try manager.createDirectory(at: fresh, withIntermediateDirectories: true)
            let whole = await withTaskGroup(of: Bool.self) { group in
                for path in paths {
                    group.addTask {
                        let file = fresh.appending(path: path.isEmpty ? "index.html" : path)
                        guard let data = await Self.get(path.isEmpty ? home : home.appending(path: path), session) else { return false }
                        try? FileManager.default.createDirectory(at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
                        return (try? data.write(to: file)) != nil
                    }
                }
                return await group.allSatisfy { $0 }
            }
            guard whole else { return } // never keep half a version
            try worker.write(to: fresh.appending(path: "sw.js"), atomically: true, encoding: .utf8)
            try server.url.absoluteString.write(to: fresh.appending(path: "server.txt"), atomically: true, encoding: .utf8)
            try manager.createDirectory(at: .applicationSupportDirectory, withIntermediateDirectories: true)
            try? manager.removeItem(at: folder)
            try manager.moveItem(at: fresh, to: folder)
            var place = folder, out = URLResourceValues()
            out.isExcludedFromBackup = true
            try? place.setResourceValues(out)
        } catch {}
    }

    /// The paths in the service worker's SHELL list, without the first slash. The start page is an empty path.
    static func files(in worker: String) -> [String] {
        guard let start = worker.range(of: "const SHELL = ["), let end = worker.range(of: "]", range: start.upperBound..<worker.endIndex) else { return [] }
        return worker[start.upperBound..<end.lowerBound].split(separator: "'").filter { $0.hasPrefix("/") && !$0.contains("..") }.map { String($0.dropFirst()) }
    }

    private static func get(_ url: URL, _ session: URLSession) async -> Data? {
        guard let (data, response) = try? await session.data(from: url), (response as? HTTPURLResponse)?.statusCode == 200 else { return nil }
        return data
    }

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url, !url.path().contains(".."), let data = try? Data(contentsOf: folder.appending(path: url.path(percentEncoded: false))) else {
            return task.didFailWithError(URLError(.fileDoesNotExist))
        }
        let headers = ["Content-Type": Self.types[url.pathExtension] ?? "application/octet-stream", "Access-Control-Allow-Origin": "*"]
        task.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: nil, headerFields: headers)!)
        task.didReceive(data)
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}
