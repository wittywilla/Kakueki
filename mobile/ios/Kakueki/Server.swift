import Foundation

/// The full app has the whole course inside, and a server is optional. Kakueki Lite needs one.
enum Edition {
    #if FULL
    static let full = true
    #else
    static let full = false
    #endif
    static var name: String { full ? "full" : "lite" }
}

/// The one place this app shows: a server, or the course inside the full app. Everything else opens in the browser.
struct Server: Equatable {
    static let demo = Server("https://kakueki.app/demo/", path: "/demo/")!
    /// Progress is stored under this address, so it must never change.
    static let inside = Server(inside: "\(InsidePages.scheme)://app/")
    let url: URL
    private let path: String

    /// Nil unless the address is https, or plain http on a home or private network. `isHome` in shared/address.js and Server.kt hold the same rule.
    init?(_ text: String, path: String = "/") {
        guard let parts = URLComponents(string: text), let scheme = parts.scheme?.lowercased(), let host = Server.host(parts), parts.user == nil, parts.password == nil,
              scheme == "https" || (scheme == "http" && Server.isHome(host)) else { return nil }
        var clean = URLComponents()
        clean.scheme = scheme
        clean.host = host.contains(":") ? "[\(host)]" : host
        clean.port = parts.port == Server.port(scheme) ? nil : parts.port
        clean.path = path
        guard let url = clean.url else { return nil }
        self.url = url
        self.path = path
    }

    private init(inside: String) { url = URL(string: inside)!; path = "/" }

    var isDemo: Bool { self == .demo }
    var isInside: Bool { self == .inside }

    func owns(_ other: URL?) -> Bool {
        guard let other, let parts = URLComponents(url: other.standardized, resolvingAgainstBaseURL: true), parts.user == nil else { return false }
        return owns(scheme: parts.scheme ?? "", host: Server.host(parts) ?? "", port: parts.port ?? 0) && (path == "/" || parts.path.hasPrefix(path))
    }

    func owns(scheme: String, host: String, port: Int) -> Bool {
        guard let mine = URLComponents(url: url, resolvingAgainstBaseURL: false) else { return false }
        let bare = host.trimmingCharacters(in: ["[", "]"]).lowercased()
        return mine.scheme == scheme.lowercased() && Server.host(mine) == bare && (mine.port ?? Server.port(mine.scheme!)) == (port == 0 ? Server.port(scheme) : port)
    }

    static func isHome(_ host: String) -> Bool {
        if host.contains(":") { return host == "::1" || host.range(of: "^(f[cd][0-9a-f]{2}|fe[89ab][0-9a-f]):", options: .regularExpression) != nil }
        let n = host.split(separator: ".", omittingEmptySubsequences: false).map { Int($0) ?? -1 }
        if n.count == 4, n.allSatisfy({ (0...255).contains($0) }) {
            return n[0] == 10 || n[0] == 127 || (n[0] == 172 && (16...31).contains(n[1])) || (n[0] == 192 && n[1] == 168) || (n[0] == 169 && n[1] == 254) || (n[0] == 100 && (64...127).contains(n[1]))
        }
        return host == "localhost" || host.hasSuffix(".local") || !host.contains(".")
    }

    private static func host(_ parts: URLComponents) -> String? {
        guard let host = parts.host?.trimmingCharacters(in: ["[", "]"]).lowercased(), !host.isEmpty else { return nil }
        return host
    }

    private static func port(_ scheme: String) -> Int { scheme.lowercased() == "http" ? 80 : 443 }
}

/// Remembers the server between launches.
enum Saved {
    private static let key = "server"
    static var server: Server? {
        get { UserDefaults.standard.string(forKey: key).flatMap { $0 == Server.demo.url.absoluteString ? .demo : Server($0) } }
        set { UserDefaults.standard.set(newValue?.url.absoluteString, forKey: key) }
    }
}
