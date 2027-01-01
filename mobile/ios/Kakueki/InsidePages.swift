import Foundation
import WebKit

/// The whole course, from the folder inside the full app (mobile/EDITIONS.md). Nothing here ever uses the network.
final class InsidePages: NSObject, WKURLSchemeHandler {
    nonisolated static let scheme = "kakueki-inside"
    // The same as CSP and TYPES in server/index.js. A test compares them.
    nonisolated static let policy = "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
    nonisolated static let types = ["html": "text/html; charset=utf-8", "js": "text/javascript; charset=utf-8", "css": "text/css; charset=utf-8", "svg": "image/svg+xml", "png": "image/png", "woff2": "font/woff2", "txt": "text/plain; charset=utf-8", "mp3": "audio/mpeg", "webmanifest": "application/manifest+json", "json": "application/json", "wasm": "application/wasm"]
    nonisolated static let folder = Bundle.main.resourceURL!.appending(path: "inside", directoryHint: .isDirectory)
    private let folder: URL, piece: Int
    private var running: [ObjectIdentifier: Task<Void, Never>] = [:]

    init(folder: URL = InsidePages.folder, piece: Int = 1 << 20) { self.folder = folder; self.piece = piece }

    // WebKit throws if a stopped task hears from us. Both methods run on the main thread, and so does everything said to a task, right after checking that it's still wanted.
    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        let id = ObjectIdentifier(task), request = task.request
        running[id] = Task {
            let answer = await Self.answer(request, in: folder)
            defer { running[id] = nil; try? answer.file?.close() }
            guard !Task.isCancelled else { return }
            task.didReceive(answer.response)
            var left = answer.length
            while left > 0, let file = answer.file {
                let data = await Self.read(file, min(left, piece))
                guard !Task.isCancelled else { return }
                guard let data, !data.isEmpty else { return task.didFailWithError(URLError(.cannotDecodeRawData)) }
                left -= data.count
                task.didReceive(data)
            }
            task.didFinish()
        }
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) { running.removeValue(forKey: ObjectIdentifier(task))?.cancel() }

    /// WebKit leaves a new site's storage out of the device's backups for the first week. Here that's the person's only copy of their progress, so it goes in from the start.
    nonisolated static func backUp(_ library: URL = .libraryDirectory) async {
        let sites = library.appending(path: "WebKit"), all = FileManager.default.enumerator(at: sites, includingPropertiesForKeys: [.isExcludedFromBackupKey])
        while var place = all?.nextObject() as? URL {
            guard (try? place.resourceValues(forKeys: [.isExcludedFromBackupKey]))?.isExcludedFromBackup == true,
                  let origin = try? Data(contentsOf: place.appending(path: "origin")), origin.range(of: Data(scheme.utf8)) != nil else { continue }
            var back = URLResourceValues()
            back.isExcludedFromBackup = false
            try? place.setResourceValues(back)
        }
    }

    struct Answer { let response: HTTPURLResponse, file: FileHandle?, length: Int }

    private nonisolated static func read(_ file: FileHandle, _ count: Int) async -> Data? { try? file.read(upToCount: count) }

    /// What to say, and the file to read it from, already at the right place.
    nonisolated static func answer(_ request: URLRequest, in folder: URL) async -> Answer {
        let url = request.url!, method = request.httpMethod ?? "GET"
        func say(_ status: Int, _ more: [String: String] = [:], _ file: FileHandle? = nil, _ length: Int = 0) -> Answer {
            let always = ["Content-Type": "text/plain; charset=utf-8", "Content-Length": "\(length)", "Cache-Control": "no-cache", "Cross-Origin-Opener-Policy": "same-origin", "Cross-Origin-Embedder-Policy": "require-corp", "X-Content-Type-Options": "nosniff"]
            return Answer(response: HTTPURLResponse(url: url, statusCode: status, httpVersion: "HTTP/1.1", headerFields: always.merging(more) { $1 })!, file: method == "HEAD" ? nil : file, length: length)
        }
        guard ["GET", "HEAD"].contains(method) else { return say(405, ["Allow": "GET, HEAD"]) }
        guard let place = path(url).map({ folder.appending(path: $0, directoryHint: .notDirectory) }), (try? place.resourceValues(forKeys: [.isRegularFileKey]))?.isRegularFile == true,
              let file = try? FileHandle(forReadingFrom: place), let size = try? file.seekToEnd() else { return say(404) }
        var headers = ["Content-Type": types[place.pathExtension] ?? "application/octet-stream", "Accept-Ranges": "bytes"]
        if place.pathExtension == "html" { headers["Content-Security-Policy"] = policy }
        switch part(request.value(forHTTPHeaderField: "Range"), of: Int(size)) {
        case .all:
            try? file.seek(toOffset: 0)
            return say(200, headers, file, Int(size))
        case .some(let bytes):
            try? file.seek(toOffset: UInt64(bytes.lowerBound))
            headers["Content-Range"] = "bytes \(bytes.lowerBound)-\(bytes.upperBound - 1)/\(size)"
            return say(206, headers, file, bytes.count)
        case .none:
            try? file.close()
            return say(416, ["Content-Range": "bytes */\(size)"])
        }
    }

    /// Where a file is inside the folder. Nil for anywhere else.
    nonisolated static func path(_ url: URL) -> String? {
        guard url.scheme == scheme, url.host() == "app", url.port == nil else { return nil }
        let path = url.path(percentEncoded: false), parts = path.split(separator: "/", omittingEmptySubsequences: false).dropFirst()
        if path.isEmpty || path == "/" { return "index.html" }
        return path.contains("\0") || path.contains("\\") || parts.contains { ["", ".", ".."].contains($0) } ? nil : parts.joined(separator: "/")
    }

    enum Part: Equatable { case all, some(Range<Int>), none }

    /// The bytes that a Range header asks for. As in HTTP, one that makes no sense, or asks for several parts, gets the whole file.
    nonisolated static func part(_ header: String?, of size: Int) -> Part {
        guard let match = header?.wholeMatch(of: /bytes=(\d*)-(\d*)/), !(match.1.isEmpty && match.2.isEmpty) else { return .all }
        let first = Int(match.1) ?? .max, last = Int(match.2) ?? .max
        if match.1.isEmpty { return last == 0 || size == 0 ? .none : .some(max(0, size - last)..<size) }
        if !match.2.isEmpty, last < first { return .all }
        return first >= size ? .none : .some(first..<min(last, size - 1) + 1)
    }
}
