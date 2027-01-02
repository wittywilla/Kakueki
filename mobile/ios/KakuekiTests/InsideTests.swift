import Foundation
import Testing
import UIKit
import WebKit
#if FULL
@testable import Kakueki
#else
@testable import KakuekiLite
#endif

/// A small bundle to serve, made fresh for each test.
private func bundle(_ files: [String: Data] = [:]) throws -> URL {
    let folder = FileManager.default.temporaryDirectory.appending(path: "bundle-\(UUID().uuidString)/inside", directoryHint: .isDirectory)
    for (path, data) in files.merging(["index.html": Data("<!DOCTYPE html><title>hello</title>".utf8), "big.bin": Data((0..<100_000).map { UInt8($0 % 251) })], uniquingKeysWith: { mine, _ in mine }) {
        let file = folder.appending(path: path)
        try FileManager.default.createDirectory(at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
        try data.write(to: file)
    }
    try Data("secret".utf8).write(to: folder.deletingLastPathComponent().appending(path: "secret.txt"))
    return folder
}

private func ask(_ path: String, _ folder: URL, range: String? = nil, method: String = "GET") async throws -> (status: Int, headers: HTTPURLResponse, body: Data) {
    var request = URLRequest(url: try #require(URL(string: path.contains(":") ? path : "kakueki-inside://app" + path)))
    request.httpMethod = method
    request.setValue(range, forHTTPHeaderField: "Range")
    let answer = await InsidePages.answer(request, in: folder), body = try answer.length == 0 ? nil : answer.file?.read(upToCount: answer.length)
    return (answer.response.statusCode, answer.response, body ?? Data())
}

/// Stands in for WebKit, and like WebKit it can't bear to hear about a task it has stopped.
private final class FakeTask: NSObject, WKURLSchemeTask {
    let request: URLRequest
    var status = 0, pieces: [Int] = [], ended = false, stopped = false, late = false, onPiece: () -> Void = {}
    init(_ url: String) { request = URLRequest(url: URL(string: url)!) }
    private func heard() { #expect(Thread.isMainThread); if stopped || ended { late = true } }
    func didReceive(_ response: URLResponse) { heard(); status = (response as? HTTPURLResponse)?.statusCode ?? 0 }
    func didReceive(_ data: Data) { heard(); pieces.append(data.count); onPiece() }
    func didFinish() { heard(); ended = true }
    func didFailWithError(_ error: any Error) { heard(); ended = true }
}

@MainActor struct InsideTests {
    @Test func theRightFileAndTheRightHeaders() async throws {
        let folder = try bundle(["a/b c.js": Data("1".utf8), "x.wasm": Data("2".utf8), "odd": Data("3".utf8)])
        let home = try await ask("/", folder)
        #expect(home.status == 200 && String(decoding: home.body, as: UTF8.self).contains("hello"))
        #expect(home.headers.value(forHTTPHeaderField: "Content-Security-Policy") == InsidePages.policy)
        for path in ["/", "/a/b%20c.js", "/missing.js"] {
            let headers = try await ask(path, folder).headers
            #expect(headers.value(forHTTPHeaderField: "Cross-Origin-Opener-Policy") == "same-origin")
            #expect(headers.value(forHTTPHeaderField: "Cross-Origin-Embedder-Policy") == "require-corp")
            #expect(headers.value(forHTTPHeaderField: "X-Content-Type-Options") == "nosniff")
        }
        for (path, type) in ["/": "text/html; charset=utf-8", "/a/b%20c.js?v=1": "text/javascript; charset=utf-8", "/x.wasm": "application/wasm", "/odd": "application/octet-stream"] {
            #expect(try await ask(path, folder).headers.value(forHTTPHeaderField: "Content-Type") == type, "\(path)")
        }
        let head = try await ask("/big.bin", folder, method: "HEAD")
        #expect(head.status == 200 && head.body.isEmpty && head.headers.value(forHTTPHeaderField: "Content-Length") == "100000")
        #expect(try await ask("/big.bin", folder, method: "POST").status == 405)
    }

    @Test(arguments: ["/missing.js", "/a", "/a/", "//index.html", "/../secret.txt", "/a/../../secret.txt", "/%2e%2e/secret.txt", "/..%2fsecret.txt", "/%2E%2E%2Fsecret.txt", "/a/..%5c..%5csecret.txt", "/index.html%00.js", "kakueki-inside://other/index.html", "kakueki-inside://app:80/index.html"])
    func nothingElseIsThere(_ path: String) async throws {
        let answer = try await ask(path, bundle(["a/b.js": Data()]))
        #expect(answer.status == 404 && answer.body.isEmpty)
    }

    @Test func onlyTheBytesAskedFor() async throws {
        let folder = try bundle(), whole = try Data(contentsOf: folder.appending(path: "big.bin"))
        for (range, from, to) in [("bytes=0-0", 0, 0), ("bytes=70000-70099", 70000, 70099), ("bytes=99990-", 99990, 99999), ("bytes=-5", 99995, 99999), ("bytes=99990-500000", 99990, 99999), ("bytes=-500000", 0, 99999)] {
            let part = try await ask("/big.bin", folder, range: range)
            #expect(part.status == 206 && part.body == whole[from...to], "\(range)")
            #expect(part.headers.value(forHTTPHeaderField: "Content-Range") == "bytes \(from)-\(to)/100000", "\(range)")
            #expect(part.headers.value(forHTTPHeaderField: "Content-Length") == "\(to - from + 1)", "\(range)")
        }
        for range in ["bytes=100000-", "bytes=-0", "bytes=99999999999999999999-"] {
            let none = try await ask("/big.bin", folder, range: range)
            #expect(none.status == 416 && none.body.isEmpty && none.headers.value(forHTTPHeaderField: "Content-Range") == "bytes */100000", "\(range)")
        }
        for range in ["bytes=5-2", "bytes=-", "bytes=a-b", "lines=1-2", "bytes=0-1,4-5"] { #expect(try await ask("/big.bin", folder, range: range).status == 200, "\(range)") }
    }

    @Test func aStoppedRequestHearsNothingMore() async throws {
        let pages = InsidePages(folder: try bundle(), piece: 1000), web = WKWebView()
        let whole = FakeTask("kakueki-inside://app/big.bin")
        pages.webView(web, start: whole)
        for _ in 0..<200 where !whole.ended { try await Task.sleep(for: .milliseconds(10)) }
        #expect(whole.status == 200 && whole.pieces.reduce(0, +) == 100_000 && whole.pieces.count == 100 && !whole.late)
        // Stopped at once, in the middle, and after the end.
        let early = FakeTask("kakueki-inside://app/big.bin"), middle = FakeTask("kakueki-inside://app/big.bin")
        pages.webView(web, start: early)
        early.stopped = true
        pages.webView(web, stop: early)
        middle.onPiece = { [unowned middle] in if middle.pieces.count == 3 { middle.stopped = true; pages.webView(web, stop: middle) } }
        pages.webView(web, start: middle)
        pages.webView(web, stop: whole)
        try await Task.sleep(for: .milliseconds(300))
        #expect(early.status == 0 && !early.late)
        #expect(middle.pieces.count == 3 && !middle.ended && !middle.late)
    }

    @Test func theSameRulesAsTheServer() throws {
        let source = try String(contentsOf: URL(filePath: #filePath).appending(path: "../../../../server/index.js").standardized, encoding: .utf8)
        #expect(source.contains("const CSP = \"\(InsidePages.policy)\""))
        for match in try #require(source.firstMatch(of: /const TYPES = \{(.*)\}/)).1.matches(of: /'\.(\w+)': '([^']+)'/) { #expect(InsidePages.types[String(match.1)] == String(match.2)) }
    }

    /// Everything the course needs from the browser, at the address the app uses.
    @Test func whatTheCourseNeedsWorksHere() async throws {
        var wav = Data("RIFF".utf8)
        func add<T: FixedWidthInteger>(_ n: T) { withUnsafeBytes(of: n.littleEndian) { wav.append(contentsOf: $0) } }
        add(UInt32(36 + 16000)); wav.append(Data("WAVEfmt ".utf8)); add(UInt32(16)); add(UInt16(1)); add(UInt16(1)); add(UInt32(8000)); add(UInt32(16000)); add(UInt16(2)); add(UInt16(16)); wav.append(Data("data".utf8)); add(UInt32(16000)); wav.append(Data(count: 16000))
        let page = """
            const out = {}, text = e => String(e?.message || e), limit = (p, what) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error(what + ' took too long')), 30000))]);
            const check = async (name, f) => { try { out[name] = await limit(f(), name); } catch (e) { out[name] = text(e); } };
            const wasm = new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,127,3,2,1,0,7,5,1,1,102,0,0,10,6,1,4,0,65,42,11]);
            await check('secure', async () => isSecureContext);
            await check('isolated', async () => crossOriginIsolated);
            await check('module', async () => (await import('./part.js')).answer === 42);
            await check('range', async () => { const r = await fetch('/big.bin', { headers: { Range: 'bytes=251-253' } }); return r.status === 206 && r.headers.get('content-range') === 'bytes 251-253/100000' && [...new Uint8Array(await r.arrayBuffer())].join() === '0,1,2'; });
            await check('whole', async () => (await (await fetch('/big.bin')).arrayBuffer()).byteLength === 100000);
            await check('missing', async () => (await fetch('/nothing.js')).status === 404);
            await check('aborted', async () => { const c = new AbortController(), r = fetch('/big.bin', { signal: c.signal }); c.abort(); try { await r; return false; } catch (e) { return e.name === 'AbortError'; } });
            await check('wasm', async () => (await WebAssembly.instantiate(wasm)).instance.exports.f() === 42);
            await check('streaming', async () => (await WebAssembly.instantiateStreaming(fetch('/f.wasm'))).instance.exports.f() === 42);
            await check('worker', () => new Promise((ok, no) => { const w = new Worker('/worker.js', { type: 'module' }); w.onmessage = e => ok(e.data === 42); w.onerror = e => no(new Error('worker: ' + e.message)); w.postMessage(wasm); }));
            await check('digest', async () => new Uint8Array(await crypto.subtle.digest('SHA-256', new Uint8Array(3))).length === 32);
            await check('microphone', async () => typeof navigator.mediaDevices?.getUserMedia === 'function');
            await check('database', () => new Promise((ok, no) => { const o = indexedDB.open('t', 1); o.onupgradeneeded = () => o.result.createObjectStore('s'); o.onerror = () => no(o.error); o.onsuccess = () => { const t = o.result.transaction('s', 'readwrite'); t.objectStore('s').put(42, 'k'); t.oncomplete = () => { o.result.transaction('s').objectStore('s').get('k').onsuccess = e => ok(e.target.result === 42); }; t.onerror = () => no(t.error); }; }));
            await check('blob', async () => { const a = new Audio(URL.createObjectURL(new Blob([await (await fetch('/quiet.wav')).arrayBuffer()], { type: 'audio/wav' }))); a.muted = true; await new Promise((ok, no) => { a.oncanplaythrough = ok; a.onerror = () => no(new Error('audio ' + a.error?.message)); a.load(); }); return Math.abs(a.duration - 1) < .05; });
            await check('file', async () => { const a = new Audio('/quiet.wav'); a.muted = true; await new Promise((ok, no) => { a.oncanplaythrough = ok; a.onerror = () => no(new Error('audio ' + a.error?.message)); a.load(); }); return Math.abs(a.duration - 1) < .05; });
            await check('outside', async () => { try { await fetch('https://example.com/'); return false; } catch { return true; } });
            await check('inline', async () => { const s = document.createElement('script'); s.textContent = 'globalThis.bad = 1'; document.head.append(s); return !globalThis.bad; });
            window.out = JSON.stringify(out);
            """
        let wasm = Data([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 127, 3, 2, 1, 0, 7, 5, 1, 1, 102, 0, 0, 10, 6, 1, 4, 0, 65, 42, 11])
        let folder = try bundle(["index.html": Data("<!DOCTYPE html><body><script type=\"module\" src=\"/page.js\"></script>".utf8), "page.js": Data(page.utf8), "part.js": Data("export const answer = 42;".utf8), "f.wasm": wasm, "quiet.wav": wav,
                                 "worker.js": Data("import { answer } from './part.js'; onmessage = async e => postMessage((await WebAssembly.instantiate(e.data)).instance.exports.f() === answer ? 42 : 0);".utf8)])
        let settings = WKWebViewConfiguration()
        settings.websiteDataStore = .nonPersistent()
        settings.mediaTypesRequiringUserActionForPlayback = []
        settings.setURLSchemeHandler(InsidePages(folder: folder), forURLScheme: InsidePages.scheme)
        let scene = try #require(UIApplication.shared.connectedScenes.first as? UIWindowScene), window = UIWindow(windowScene: scene), web = WKWebView(frame: CGRect(x: 0, y: 0, width: 300, height: 300), configuration: settings)
        window.addSubview(web)
        window.isHidden = false
        defer { window.isHidden = true }
        web.load(URLRequest(url: Server.inside.url))
        var out: String?
        for _ in 0..<1800 where out == nil { try await Task.sleep(for: .milliseconds(100)); out = try await web.evaluateJavaScript("window.out") as? String }
        let text = try #require(out), found = try #require(JSONSerialization.jsonObject(with: Data(text.utf8)) as? [String: Any])
        print("WEB FEATURES", found)
        #expect(found.count == 17)
        for (name, result) in found where name != "isolated" { #expect(result as? Bool == true, "\(name): \(result)") }
    }

    // MARK: Who may do what

    private func station(_ server: Server) throws -> WKWebView {
        let page = StationViewController(server: server)
        page.loadViewIfNeeded()
        return try #require(page.view.subviews.compactMap { $0 as? WKWebView }.first)
    }

    /// Whether a page in this web view can see the handler, whatever that page is.
    private func canSave(_ web: WKWebView) async throws -> Bool {
        try await web.evaluateJavaScript("!!globalThis.webkit?.messageHandlers?.\(StationViewController.saver)") as? Bool == true
    }

    @Test func onlyThePageInsideCanSaveFiles() async throws {
        #expect(try await canSave(station(.inside)))
        for other in [Server("https://kakueki.example.com/")!, Server("http://192.168.1.20:4649/")!, .demo] {
            let web = try station(other)
            #expect(try await !canSave(web), "\(other.url)")
            #expect(web.configuration.urlSchemeHandler(forURLScheme: InsidePages.scheme) == nil) // and a server's page can't read the course inside
            #expect(!other.owns(Server.inside.url) && !Server.inside.owns(other.url))
        }
        #expect(Server(Server.inside.url.absoluteString) == nil) // nobody can type it or scan it either
    }

    @Test func theMicrophoneInside() {
        #expect(StationViewController.mayListen(.inside, "kakueki-inside", "app", 0, .microphone))
        #expect(!StationViewController.mayListen(.inside, "kakueki-inside", "app", 0, .camera))
        #expect(!StationViewController.mayListen(.inside, "https", "app", 0, .microphone))
    }

    @Test func aNameCantLeadAnywhereElse() {
        for (name, file) in ["kakueki-2027-01-01.json": "kakueki-2027-01-01.json", "../../x.json": "x.json", "a/b.json": "b.json", "..": "Kakueki", "": "Kakueki", ".hidden": "hidden", "進み具合.json": "進み具合.json"] {
            let place = StationViewController.place(name)
            #expect(place.lastPathComponent == file)
            #expect(place.deletingLastPathComponent().deletingLastPathComponent().standardized.path() == FileManager.default.temporaryDirectory.standardized.path())
        }
    }

    @Test func eachPageKnowsWhereItIs() async throws {
        for (server, end) in [(Server.inside, "KakuekiInside/1 KakuekiJoin/1"), (Server("https://kakueki.example.com/")!, "KakuekiClient/1")] {
            let agent = try await station(server).evaluateJavaScript("navigator.userAgent") as? String
            #expect(agent?.hasSuffix(" KakuekiApp/\(StationViewController.version) (apple) \(end)") == true, "\(agent ?? "")")
        }
    }

    @Test func progressGoesInBackups() async throws {
        let library = try bundle(), site = library.appending(path: "WebKit/a/b", directoryHint: .isDirectory), other = library.appending(path: "WebKit/a/c", directoryHint: .isDirectory)
        func left(out place: URL) throws -> Bool? { try URL(filePath: place.path()).resourceValues(forKeys: [.isExcludedFromBackupKey]).isExcludedFromBackup }
        for (var place, origin) in [(site, "kakueki-inside app"), (other, "https kakueki.example.com")] {
            try FileManager.default.createDirectory(at: place, withIntermediateDirectories: true)
            try Data(origin.utf8).write(to: place.appending(path: "origin"))
            var out = URLResourceValues()
            out.isExcludedFromBackup = true
            try place.setResourceValues(out)
        }
        await InsidePages.backUp(library)
        #expect(try left(out: site) == false && left(out: other) == true)
    }

    #if FULL
    /// On an iPad the sheet needs somewhere to point to, or the app would crash.
    @Test func savingOpensTheShareSheet() async throws {
        let scene = try #require(UIApplication.shared.connectedScenes.first as? UIWindowScene), window = UIWindow(windowScene: scene), page = StationViewController(server: .inside)
        window.rootViewController = page
        window.isHidden = false
        defer { window.isHidden = true }
        let web = try #require(page.view.subviews.compactMap { $0 as? WKWebView }.first)
        for _ in 0..<400 where try await web.evaluateJavaScript("location.protocol + document.readyState") as? String != "kakueki-inside:complete" { try await Task.sleep(for: .milliseconds(50)) }
        _ = try await web.evaluateJavaScript("webkit.messageHandlers.\(StationViewController.saver).postMessage({ name: 'mine.json', text: '{}' }); 1")
        for _ in 0..<100 where page.presentedViewController == nil { try await Task.sleep(for: .milliseconds(50)) }
        #expect(page.presentedViewController is UIActivityViewController)
        await withCheckedContinuation { done in page.dismiss(animated: false) { done.resume() } }
    }

    nonisolated static let withVoice = FileManager.default.fileExists(atPath: InsidePages.folder.appending(path: "voice.bin").path())

    /// The real bundle, when it was packed with its big files: a line is found in the voice file and decoded, and the speech model hears it. Nothing is played.
    @Test(.enabled(if: withVoice, "Packed with --no-voice"), .timeLimit(.minutes(2))) func theVoiceAndTheListeningInside() async throws {
        let scene = try #require(UIApplication.shared.connectedScenes.first as? UIWindowScene), window = UIWindow(windowScene: scene), page = StationViewController(server: .inside)
        window.rootViewController = page
        window.isHidden = false
        defer { window.isHidden = true }
        let web = try #require(page.view.subviews.compactMap { $0 as? WKWebView }.first)
        for _ in 0..<1200 where try await web.evaluateJavaScript("document.readyState === 'complete' && !!document.querySelector('main')") as? Bool != true { try await Task.sleep(for: .milliseconds(50)) }
        // Asked and then waited for, because WebKit's own way to wait needs a library that iOS 18 and earlier don't have when Xcode 26 builds this.
        _ = try await web.evaluateJavaScript("""
            window.heard = null; (async () => {
            const r = await fetch('/api/tts?text=' + encodeURIComponent('猫')); if (!r.ok) throw new Error('The voice answered ' + r.status); const line = await r.blob(), sound = await new OfflineAudioContext(1, 1, 16000).decodeAudioData(await line.arrayBuffer()), pcm = sound.getChannelData(0);
            const a = new Audio(URL.createObjectURL(line)); a.muted = true; await new Promise((ok, no) => { a.oncanplaythrough = ok; a.onerror = () => no(new Error('The line would not load: ' + a.error?.code)); a.load(); }); // as the app plays it
            const get = async f => (await fetch('/listening/' + f)).arrayBuffer(), w = new Worker('/hearing-worker.js', { type: 'module' }), ask = m => new Promise((ok, no) => { w.onmessage = e => e.data.error ? no(new Error(e.data.error)) : ok(e.data.result); w.onerror = e => no(new Error(e.message)); w.postMessage(m); });
            let result = null, trouble = ''; try { await ask({ id: 1, runtime: await get('runtime.wasm'), model: await get('sounds.onnx') }); result = await ask({ id: 2, pcm, kana: 'ねこ' }); } catch (e) { trouble = e.message; } w.terminate();
            return { status: r.status, seconds: sound.duration, line: a.duration, loudest: pcm.reduce((a, x) => Math.max(a, Math.abs(x)), 0), result: JSON.stringify(result), trouble };
            })().then(r => { window.heard = JSON.stringify(r); }, e => { window.heard = JSON.stringify({ trouble: String(e) }); }); 1
            """)
        var text: String?
        for _ in 0..<1800 where text == nil { try await Task.sleep(for: .milliseconds(100)); text = try await web.evaluateJavaScript("window.heard") as? String }
        let answer = try JSONSerialization.jsonObject(with: Data(#require(text).utf8)) as? [String: Any]
        let found = try #require(answer)
        print("VOICE", found)
        #expect(found["status"] as? Int == 200)
        #expect((0.2...5).contains(found["seconds"] as? Double ?? 0) && found["loudest"] as? Double ?? 0 > 0.05)
        #expect((0.2...5).contains(found["line"] as? Double ?? 0))
        // On iOS 17.0 the model can't start. It has to say so, because then the page uses its simpler check instead.
        let heard = found["result"] as? String != "null"
        if #available(iOS 18, *) { #expect(heard, "\(found["trouble"] ?? "")") } else { #expect(heard || (found["trouble"] as? String)?.isEmpty == false) }
    }
    #endif

    // MARK: The two editions

    @Test func thisEdition() throws {
        let info = try #require(Bundle.main.infoDictionary), start = ConnectViewController.start(nil, nil, camera: false), inside = FileManager.default.fileExists(atPath: InsidePages.folder.path())
        #if FULL
        #expect(Bundle.main.bundleIdentifier == "app.kakueki" && info["CFBundleDisplayName"] as? String == "Kakueki")
        #expect(start["edition"] as? String == "full" && start["inside"] as? Bool == true && inside)
        // Every file in the list is there, and is the size it should be.
        struct List: Decodable { struct File: Decodable { let path: String, bytes: Int }; let files: [File] }
        let list = try JSONDecoder().decode(List.self, from: Data(contentsOf: InsidePages.folder.appending(path: "files.json")))
        #expect(!list.files.isEmpty)
        for file in list.files { #expect(try InsidePages.folder.appending(path: file.path).resourceValues(forKeys: [.fileSizeKey]).fileSize == file.bytes, "\(file.path)") }
        #else
        #expect(Bundle.main.bundleIdentifier == "app.kakueki.client" && info["CFBundleDisplayName"] as? String == "Kakueki Lite")
        #expect(start["edition"] as? String == "lite" && start["inside"] == nil && !inside)
        #endif
    }
}
