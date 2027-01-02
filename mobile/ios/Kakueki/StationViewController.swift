import AVFoundation
import PhotosUI
import UIKit
import WebKit

/// Kakueki itself, from inside the app or from the person's own server. A server's page can ask to change server, and for what Device.swift allows. The one inside can also save a file and join a server.
final class StationViewController: UIViewController, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate, WKScriptMessageHandler, WKScriptMessageHandlerWithReply, UIDocumentPickerDelegate, PHPickerViewControllerDelegate {
    private let server: Server, device: Device
    private var web: WKWebView!, colour: NSKeyValueObservation?
    private let train = UIImageView(image: UIImage(named: "Train")), spinner = UIActivityIndicatorView(style: .medium)
    private lazy var kept = KeptPages(server: server)
    private var offline = false, files: [ObjectIdentifier: URL] = [:], choosing: CheckedContinuation<[URL]?, Never>?
    static let saver = "kakuekiFiles", version = Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "0"

    init(server: Server) { self.server = server; device = Device(server: server); super.init(nibName: nil, bundle: nil) }
    required init?(coder: NSCoder) { fatalError("not used") }

    // Kakueki has its own light and dark themes, so the clock follows the page and not the device. Above the demo it's on our own dark bar.
    override var preferredStatusBarStyle: UIStatusBarStyle {
        if server.isDemo { return .lightContent }
        var white: CGFloat = 1
        web.underPageBackgroundColor.resolvedColor(with: traitCollection).getWhite(&white, alpha: nil)
        return white < 0.5 ? .lightContent : .darkContent
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        let settings = WKWebViewConfiguration()
        // client/stores.js reads the store, and client/app.js the last part.
        settings.applicationNameForUserAgent = "Mobile/15E148 KakuekiApp/\(Self.version) (apple) Kakueki\(server.isInside ? "Inside" : "Client")/1\(server.isInside ? " KakuekiJoin/1" : "")"
        settings.allowsInlineMediaPlayback = true
        settings.mediaTypesRequiringUserActionForPlayback = []
        if server.isInside {
            settings.setURLSchemeHandler(InsidePages(), forURLScheme: InsidePages.scheme)
            settings.userContentController.add(WeakHandler(self), contentWorld: .page, name: Self.saver)
            settings.userContentController.addScriptMessageHandler(WeakHandler(self), contentWorld: .page, name: Joining.name)
        } else {
            settings.setURLSchemeHandler(kept, forURLScheme: KeptPages.scheme)
        }
        if !server.isDemo { device.add(to: settings.userContentController) }
        #if DEBUG
        // For testing without a sound: defaults write app.kakueki quiet -bool YES
        if UserDefaults.standard.bool(forKey: "quiet") {
            settings.userContentController.addUserScript(WKUserScript(source: "localStorage.setItem('kk-mute', '1')", injectionTime: .atDocumentStart, forMainFrameOnly: false))
        }
        #endif
        web = WKWebView(frame: .zero, configuration: settings)
        #if DEBUG
        if #available(iOS 16.4, *) { web.isInspectable = true }
        #endif
        web.navigationDelegate = self
        web.uiDelegate = self
        web.allowsBackForwardNavigationGestures = true
        web.isOpaque = false // so the train shows until the page does
        web.backgroundColor = .clear
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.translatesAutoresizingMaskIntoConstraints = false
        view.backgroundColor = UIColor(named: "Night")
        let safe = view.safeAreaLayoutGuide
        for (part, down) in [(train, 0), (spinner, 110)] as [(UIView, CGFloat)] {
            part.translatesAutoresizingMaskIntoConstraints = false
            view.addSubview(part)
            NSLayoutConstraint.activate([part.centerXAnchor.constraint(equalTo: view.centerXAnchor), part.centerYAnchor.constraint(equalTo: view.centerYAnchor, constant: down)])
        }
        spinner.color = .white
        spinner.startAnimating()
        view.addSubview(web)
        colour = web.observe(\.underPageBackgroundColor) { [weak self] _, _ in
            MainActor.assumeIsolated { self?.parent?.setNeedsStatusBarAppearanceUpdate() }
        }
        // Kakueki's own pages know about the notch. The demo's don't, so it stays inside the safe area, under a bar that leads back here.
        if server.isDemo {
            var look = UIButton.Configuration.filled()
            look.title = "Connect to your server"
            look.baseBackgroundColor = UIColor(named: "Lamp")
            look.baseForegroundColor = .black
            look.cornerStyle = .capsule
            let button = UIButton(configuration: look, primaryAction: UIAction { [weak self] _ in self?.root?.chooseServer() })
            button.translatesAutoresizingMaskIntoConstraints = false
            view.addSubview(button)
            NSLayoutConstraint.activate([button.topAnchor.constraint(equalTo: safe.topAnchor, constant: 4), button.centerXAnchor.constraint(equalTo: view.centerXAnchor), button.heightAnchor.constraint(greaterThanOrEqualToConstant: 44), web.topAnchor.constraint(equalTo: button.bottomAnchor, constant: 6), web.bottomAnchor.constraint(equalTo: safe.bottomAnchor), web.leadingAnchor.constraint(equalTo: safe.leadingAnchor), web.trailingAnchor.constraint(equalTo: safe.trailingAnchor)])
        } else {
            NSLayoutConstraint.activate([web.topAnchor.constraint(equalTo: view.topAnchor), web.bottomAnchor.constraint(equalTo: view.bottomAnchor), web.leadingAnchor.constraint(equalTo: view.leadingAnchor), web.trailingAnchor.constraint(equalTo: view.trailingAnchor)])
        }
        if server.isInside { NotificationCenter.default.addObserver(self, selector: #selector(leaving), name: UIApplication.willResignActiveNotification, object: nil) }
        web.load(URLRequest(url: server.url, timeoutInterval: 10))
    }

    @objc private func leaving() { Task { await InsidePages.backUp() } }

    // MARK: Where the page may go

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
        guard let url = action.request.url else { return .cancel }
        if url.scheme == "kakueki-app" { root?.chooseServer(); return .cancel }
        if url.scheme == "data" { return action.shouldPerformDownload ? .download : .cancel } // "Save as a file", for the recovery code
        if server.owns(url) { return action.shouldPerformDownload ? .download : .allow }
        if server.isDemo, url.host == server.url.host { root?.chooseServer(); return .cancel } // the demo's own way out
        if action.targetFrame?.isMainFrame != false, action.navigationType == .linkActivated { browse(url) }
        return .cancel
    }

    // Links that ask for a new tab.
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = action.request.url { if server.owns(url) { web.load(action.request) } else { browse(url) } }
        return nil
    }

    private func browse(_ url: URL) {
        if ["https", "http", "mailto"].contains(url.scheme?.lowercased()) { UIApplication.shared.open(url) }
    }

    func webView(_ webView: WKWebView, decidePolicyFor response: WKNavigationResponse) async -> WKNavigationResponsePolicy {
        guard let http = response.response as? HTTPURLResponse else { return .allow }
        if http.value(forHTTPHeaderField: "Content-Disposition")?.lowercased().hasPrefix("attachment") == true { return .download }
        if response.isForMainFrame, (502...504).contains(http.statusCode) { unreachable("asleep"); return .cancel }
        return .allow
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        train.removeFromSuperview()
        spinner.removeFromSuperview()
        web.isOpaque = true
        if !server.isInside { device.reached = !offline }
        if !offline, !server.isDemo, !server.isInside { Task { await kept.refresh() } }
    }

    // MARK: When the server can't be reached

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) { failed(error) }
    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) { failed(error) }

    private func failed(_ error: Error) {
        let e = error as NSError
        guard e.domain == NSURLErrorDomain, e.code != NSURLErrorCancelled else { return } // a link that opened elsewhere, or a download
        // A server at home can be out of reach because iOS isn't letting this app onto the local network. It gives the same reason as for no network at all.
        let why = Checker.why(error)
        unreachable(why == "offline" && Server.isHome(server.url.host ?? "") ? "network" : why)
    }

    private func unreachable(_ why: String) {
        if !server.isInside { device.reached = false }
        // Studying goes on from the copy, unless it's the connection itself that can't be trusted.
        if !offline, !server.isInside, ["offline", "network", "notfound", "refused", "timeout", "asleep"].contains(why), let page = kept.page() {
            offline = true
            web.loadSimulatedRequest(URLRequest(url: server.url), responseHTML: page)
        } else {
            root?.chooseServer(why: why)
        }
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { webView.reload() }

    // MARK: Microphone and questions

    func webView(_ webView: WKWebView, decideMediaCapturePermissionsFor origin: WKSecurityOrigin, initiatedBy frame: WKFrameInfo, type: WKMediaCaptureType) async -> WKPermissionDecision {
        Self.mayListen(server, origin.protocol, origin.host, origin.port, type) ? .grant : .deny // iOS still asks the person the first time
    }

    static func mayListen(_ server: Server, _ scheme: String, _ host: String, _ port: Int, _ type: WKMediaCaptureType) -> Bool {
        type == .microphone && server.owns(scheme: scheme, host: host, port: port)
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo) async -> Bool {
        await withCheckedContinuation { answer in
            let box = UIAlertController(title: nil, message: message, preferredStyle: .alert)
            box.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in answer.resume(returning: false) })
            box.addAction(UIAlertAction(title: "OK", style: .default) { _ in answer.resume(returning: true) })
            present(box, animated: true)
        }
    }

    // MARK: Files, such as "Export my data" and backups

    // Data comes from Files, and a picture for a report from Photos, which needs no permission. Before iOS 18.4 there's a menu first, with files, photos and the camera in it.
    // iOS doesn't say which kind a page wants, but only the report has a place for pictures.
    static let wantsPicture = "!!document.querySelector('input[type=file][accept^=\"image/\"]')"
    @available(iOS 18.4, *)
    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters, initiatedByFrame frame: WKFrameInfo) async -> [URL]? {
        chose(nil)
        if (try? await webView.evaluateJavaScript(Self.wantsPicture)) as? Bool == true {
            var wanted = PHPickerConfiguration()
            wanted.filter = .images
            wanted.preferredAssetRepresentationMode = .compatible
            let photos = PHPickerViewController(configuration: wanted)
            photos.delegate = self
            photos.isModalInPresentation = true // so it always ends with an answer
            return await withCheckedContinuation { choosing = $0; present(photos, animated: true) }
        }
        let picker = UIDocumentPickerViewController(forOpeningContentTypes: [.item], asCopy: true)
        picker.allowsMultipleSelection = parameters.allowsMultipleSelection
        picker.delegate = self
        return await withCheckedContinuation { choosing = $0; present(picker, animated: true) }
    }

    func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) { chose(urls) }
    func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) { chose(nil) }
    func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
        picker.dismiss(animated: true)
        guard let photo = results.first?.itemProvider else { return chose(nil) }
        photo.loadFileRepresentation(forTypeIdentifier: UTType.image.identifier) { url, _ in
            // iOS takes its copy away when this ends.
            let mine = url.flatMap { from -> URL? in let to = Self.place(from.lastPathComponent); return (try? FileManager.default.copyItem(at: from, to: to)).map { to } }
            DispatchQueue.main.async { self.chose(mine.map { [$0] }) }
        }
    }
    private func chose(_ urls: [URL]?) { choosing?.resume(returning: urls); choosing = nil }

    // From the page inside the app: { name, text }.
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        let from = message.frameInfo.securityOrigin
        guard server.isInside, message.frameInfo.isMainFrame, server.owns(scheme: from.protocol, host: from.host, port: from.port),
              let ask = message.body as? [String: Any], let name = ask["name"] as? String, let text = ask["text"] as? String else { return }
        let file = Self.place(name)
        do { try text.write(to: file, atomically: true, encoding: .utf8); share(file) } catch { sorry("That didn't save", "Check that this device has some free space and try again.") }
    }

    // Joining a server, from the same page (client/join.js).
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) async -> (Any?, String?) {
        let from = message.frameInfo.securityOrigin
        guard server.isInside, message.frameInfo.isMainFrame, server.owns(scheme: from.protocol, host: from.host, port: from.port), let ask = message.body as? [String: Any] else { return (nil, "not allowed") }
        switch ask["what"] as? String {
        case "call":
            let answer = await Joining.carry(ask)
            if let there = (ask["url"] as? String).flatMap({ Server($0) }), Server.isHome(there.url.host ?? "") { device.reached = answer["status"] != nil }
            return (answer, nil)
        case "remote": return (await Remote.answer(ask), nil)
        case "can": return (["camera": AVCaptureDevice.default(for: .video) != nil], nil)
        case "scan": return (await ScannerViewController.scan(from: self).map { ["text": $0] } ?? [:], nil)
        default: return (nil, "unclear")
        }
    }

    /// A new folder for one file. The name can't lead anywhere else.
    static func place(_ name: String) -> URL {
        let folder = FileManager.default.temporaryDirectory.folder(UUID().uuidString)
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let clean = String((name.split(whereSeparator: { "/\\:\0".contains($0) }).last ?? "").drop { $0 == "." }.suffix(80))
        return folder.file(clean.isEmpty ? "Kakueki" : clean)
    }

    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) { download.delegate = self }
    func webView(_ webView: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) { download.delegate = self }

    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String) async -> URL? {
        let file = Self.place(suggestedFilename)
        files[ObjectIdentifier(download)] = file
        return file
    }

    func downloadDidFinish(_ download: WKDownload) {
        if let file = files.removeValue(forKey: ObjectIdentifier(download)) { share(file) }
    }

    private func share(_ file: URL) {
        let share = UIActivityViewController(activityItems: [file], applicationActivities: nil)
        share.completionWithItemsHandler = { _, _, _, _ in try? FileManager.default.removeItem(at: file.deletingLastPathComponent()) }
        share.popoverPresentationController?.sourceView = view
        share.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 0, height: 0)
        share.popoverPresentationController?.permittedArrowDirections = []
        present(share, animated: true)
    }

    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        files[ObjectIdentifier(download)] = nil
        sorry("That didn't download", "Check your connection to the server and try again.")
    }

    private func sorry(_ title: String, _ message: String) {
        let box = UIAlertController(title: title, message: message, preferredStyle: .alert)
        box.addAction(UIAlertAction(title: "OK", style: .default))
        present(box, animated: true)
    }
}

/// WebKit holds on to its message handlers, so this one doesn't hold on to us.
private final class WeakHandler: NSObject, WKScriptMessageHandler, WKScriptMessageHandlerWithReply {
    weak var target: StationViewController?
    init(_ target: StationViewController) { self.target = target }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) { target?.userContentController(controller, didReceive: message) }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) async -> (Any?, String?) { await target?.userContentController(controller, didReceive: message) ?? (nil, "gone") }
}
