import Foundation
import Testing
#if FULL
@testable import Kakueki
#else
@testable import KakuekiLite
#endif

/// The connection to a server from away. Ordinary builds don't have it, and must never say that they do.
@MainActor @Suite(.serialized) struct RemoteTests {
    private let request = Joining.request(["url": "http://127.0.0.1:9/", "method": "GET", "path": "/api/status"])!.1

    @Test func ordinaryBuildsDontOfferIt() async {
        guard !Remote.here else { return }
        #expect(await Remote.answer(["what": "remote"]).isEmpty)
        #expect(await Remote.carry("http://127.0.0.1:9/", request) == nil)
        Remote.open()
        Remote.close()
    }

    @Test(.timeLimit(.minutes(1))) func oneDeviceKeepsOneId() async throws {
        guard Remote.here else { return }
        _ = await Remote.answer(["server": NSNull()])
        let one = await Remote.answer([:]), id = try #require(one["id"] as? String)
        #expect(id.range(of: "^[0-9a-f]{64}$", options: .regularExpression) != nil && one["state"] as? String == "off" && one["server"] is NSNull)
        #expect((one["name"] as? String)?.isEmpty == false)
        #expect(await Remote.carry("http://127.0.0.1:9/", request) == nil) // no server yet, so it goes the ordinary way
        #expect(await Remote.answer(["server": ["id": "nonsense"]])["error"] is String)
        // A server that isn't there. Nothing was sent, and only requests for that server look for it at all.
        let there: [String: Any] = ["id": id, "at": ["127.0.0.1:9"], "out": [String](), "url": "http://127.0.0.1:9/"]
        let now = await Remote.answer(["server": there])
        #expect(now["state"] as? String == "looking" && now["url"] as? String == "http://127.0.0.1:9/")
        let start = Date()
        #expect(await Remote.carry("http://127.0.0.1:8/", request) == nil)
        #expect(Date().timeIntervalSince(start) < 1)
        #expect(await Remote.carry("http://127.0.0.1:9/", request) == nil)
        Remote.close()
        Remote.open()
        #expect(await Remote.answer([:])["id"] as? String == id) // the app's own page may have tidied the server away by now, because nobody joined it
        #expect(await Remote.answer(["server": NSNull()])["state"] as? String == "off")
    }
}
