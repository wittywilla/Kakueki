import Foundation

/// Asks an address for /api/status and passes on whatever it says. The page decides whether that's Kakueki.
enum Checker {
    static func check(_ server: Server) async -> [String: Any] {
        let settings = URLSessionConfiguration.ephemeral
        settings.timeoutIntervalForRequest = 7
        settings.timeoutIntervalForResource = 12
        let session = URLSession(configuration: settings)
        defer { session.invalidateAndCancel() }
        let home = Server.isHome(server.url.host() ?? "")
        // The first time, iOS asks about the local network, and every request fails until the person has answered. So keep trying for a while.
        for attempt in 0... {
            do {
                let (bytes, response) = try await session.bytes(from: server.url.appending(path: "api/status"))
                var body = Data()
                for try await byte in bytes { body.append(byte); if body.count > 20_000 { break } }
                return ["status": (response as? HTTPURLResponse)?.statusCode ?? 0, "url": response.url?.absoluteString ?? "", "body": String(decoding: body, as: UTF8.self)]
            } catch {
                let reason = why(error)
                if reason == "offline", home, attempt < 15 { try? await Task.sleep(for: .seconds(1)); continue }
                return ["failed": reason == "offline" && home ? "network" : reason]
            }
        }
        return ["failed": "timeout"]
    }

    /// One of the reasons that shared/address.js has words for.
    static func why(_ error: Error) -> String {
        switch (error as? URLError)?.code ?? URLError.Code(rawValue: (error as NSError).code) {
        case .serverCertificateUntrusted, .serverCertificateHasBadDate, .serverCertificateHasUnknownRoot, .serverCertificateNotYetValid: "cert"
        case .secureConnectionFailed: "tls"
        case .appTransportSecurityRequiresSecureConnection: "insecure"
        case .notConnectedToInternet, .dataNotAllowed, .internationalRoamingOff: "offline"
        case .cannotFindHost, .dnsLookupFailed: "notfound"
        case .cannotConnectToHost: "refused"
        default: "timeout"
        }
    }
}
