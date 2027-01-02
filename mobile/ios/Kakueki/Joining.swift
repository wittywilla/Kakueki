import Foundation

/// Carries a request from the page inside the app to the server that someone joined, because a page can't reach another address itself. client/join.js is the other side. Nothing is kept.
final class Joining: NSObject, URLSessionDataDelegate {
    static let name = "kakuekiJoin", most = 40_000_000
    /// What may be asked, and how long the server may stay silent. Some of these have years of progress to work through.
    static let allowed: [String: TimeInterval] = ["GET /api/status": 15, "POST /api/salt": 15, "POST /api/login": 15, "POST /api/signup": 15, "POST /api/recover": 15, "POST /api/logout": 15, "GET /api/export": 120, "GET /api/join": 120, "POST /api/join": 120, "POST /api/join/device": 15, "POST /api/sync": 120, "POST /api/sync/course": 120, "POST /api/sync/line": 15,
                                                  "GET /api/controls": 15, "POST /api/controls/on": 15, "POST /api/controls/open": 15, "POST /api/controls/stricter": 15, "POST /api/controls/need": 15, "POST /api/controls/close": 15, "GET /api/erase": 15, "POST /api/erase": 120, "POST /api/erase/withdraw": 15, "POST /api/report": 15, "GET /api/reports/mine": 15, "POST /api/stamps/picture": 15]
    private let server: Server
    private var body = Data(), done: CheckedContinuation<Void, Error>?, tooBig = false

    private init(server: Server) { self.server = server }

    /// { url, method, path, body, cookie } becomes a request. Nil for anything outside the agreement.
    static func request(_ ask: [String: Any]) -> (Server, URLRequest)? {
        guard let server = (ask["url"] as? String).flatMap({ Server($0) }), let path = ask["path"] as? String, let method = ask["method"] as? String, let patience = allowed["\(method) \(path)"] else { return nil }
        var request = URLRequest(url: server.url.file(String(path.dropFirst())), timeoutInterval: patience)
        request.httpMethod = method
        if let text = ask["body"] as? String {
            guard method == "POST", text.utf8.count <= most else { return nil }
            request.httpBody = Data(text.utf8)
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        }
        if let cookie = ask["cookie"] as? String {
            guard cookie.range(of: "^kakueki_[0-9A-Za-z_]+=[0-9A-Za-z]+\\z", options: .regularExpression) != nil else { return nil }
            request.setValue(cookie, forHTTPHeaderField: "Cookie")
        }
        return (server, request)
    }

    static func carry(_ ask: [String: Any]) async -> [String: Any] {
        guard let (server, request) = request(ask) else { return ["failed": "insecure"] }
        if let url = ask["url"] as? String, let answer = await Remote.carry(url, request) { return answer }
        let home = Server.isHome(server.url.host ?? "")
        // As in Checker: until the person has answered iOS's question about the local network, nothing leaves the device.
        for attempt in 0... {
            let one = Joining(server: server)
            do { return try await one.send(request) } catch {
                let reason = Checker.why(error)
                if reason == "offline", home, attempt < 15 { try? await Task.sleep(nanoseconds: 1_000_000_000); continue }
                return ["failed": one.tooBig ? "other" : reason == "offline" && home ? "network" : reason]
            }
        }
        return ["failed": "timeout"]
    }

    private func send(_ request: URLRequest) async throws -> [String: Any] {
        let settings = URLSessionConfiguration.ephemeral
        settings.httpCookieStorage = nil
        settings.httpShouldSetCookies = false
        settings.urlCache = nil
        settings.timeoutIntervalForRequest = request.timeoutInterval
        settings.timeoutIntervalForResource = 120
        let queue = OperationQueue()
        queue.maxConcurrentOperationCount = 1
        let session = URLSession(configuration: settings, delegate: self, delegateQueue: queue), task = session.dataTask(with: request)
        defer { session.invalidateAndCancel() }
        try await withCheckedThrowingContinuation { done = $0; task.resume() }
        guard let http = task.response as? HTTPURLResponse, let url = http.url else { throw URLError(.badServerResponse) }
        let cookies = HTTPCookie.cookies(withResponseHeaderFields: http.allHeaderFields as? [String: String] ?? [:], for: url)
        let cookie = cookies.first { $0.name.hasPrefix("kakueki_") }.map { "\($0.name)=\($0.value)" }
        let there = http.value(forHTTPHeaderField: "Location").flatMap { URL(string: $0, relativeTo: url)?.absoluteString } ?? server.url.absoluteString
        return ["status": http.statusCode, "url": there, "body": String(decoding: body, as: UTF8.self), "cookie": cookie as Any? ?? NSNull()]
    }

    func urlSession(_ session: URLSession, dataTask: URLSessionDataTask, didReceive data: Data) {
        body.append(data)
        if body.count > Self.most { tooBig = true; dataTask.cancel() }
    }

    // A password or someone's progress never follows a redirect. The page hears where it leads.
    func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse, newRequest request: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) {
        completionHandler(nil)
    }

    func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
        if let error { done?.resume(throwing: error) } else { done?.resume() }
        done = nil
    }
}
