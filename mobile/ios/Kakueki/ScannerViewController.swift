import AVFoundation
import UIKit

/// Reads the code on the server's Connect page. Nothing is recorded.
final class ScannerViewController: UIViewController, AVCaptureMetadataOutputObjectsDelegate {
    private let session = AVCaptureSession()
    private var preview: AVCaptureVideoPreviewLayer?, turning: Any?
    private var done: CheckedContinuation<String?, Never>?

    static func scan(from screen: UIViewController) async -> String? {
        guard await AVCaptureDevice.requestAccess(for: .video) else {
            let alert = UIAlertController(title: "Kakueki can't use the camera", message: "You can allow it in Settings, or type the address instead.", preferredStyle: .alert)
            alert.addAction(UIAlertAction(title: "Not now", style: .cancel))
            alert.addAction(UIAlertAction(title: "Open Settings", style: .default) { _ in UIApplication.shared.open(URL(string: UIApplication.openSettingsURLString)!) })
            screen.present(alert, animated: true)
            return nil
        }
        let scanner = ScannerViewController()
        scanner.modalPresentationStyle = .fullScreen
        return await withCheckedContinuation { scanner.done = $0; screen.present(scanner, animated: true) }
    }

    override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black
        let output = AVCaptureMetadataOutput()
        if let camera = AVCaptureDevice.default(for: .video), let input = try? AVCaptureDeviceInput(device: camera), session.canAddInput(input), session.canAddOutput(output) {
            session.addInput(input)
            session.addOutput(output)
            output.setMetadataObjectsDelegate(self, queue: .main)
            if output.availableMetadataObjectTypes.contains(.qr) { output.metadataObjectTypes = [.qr] }
            let layer = AVCaptureVideoPreviewLayer(session: session)
            layer.videoGravity = .resizeAspectFill
            view.layer.addSublayer(layer)
            preview = layer
            if #available(iOS 17, *) { turning = AVCaptureDevice.RotationCoordinator(device: camera, previewLayer: layer) }
        }

        let words = UILabel()
        words.text = "Point the camera at the code on your server's Connect page."
        words.font = .preferredFont(forTextStyle: .headline)
        words.adjustsFontForContentSizeCategory = true
        words.textColor = .white
        words.textAlignment = .center
        words.numberOfLines = 0
        var look = UIButton.Configuration.filled()
        look.title = "Cancel"
        look.buttonSize = .large
        look.baseBackgroundColor = .white
        look.baseForegroundColor = .black
        let cancel = UIButton(configuration: look, primaryAction: UIAction { [weak self] _ in self?.finish(nil) })
        let stack = UIStackView(arrangedSubviews: [words, cancel])
        stack.axis = .vertical
        stack.spacing = 16
        stack.isLayoutMarginsRelativeArrangement = true
        stack.directionalLayoutMargins = .init(top: 16, leading: 20, bottom: 16, trailing: 20)
        stack.backgroundColor = UIColor.black.withAlphaComponent(0.7)
        stack.layer.cornerRadius = 20
        stack.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(stack)
        let wide = stack.widthAnchor.constraint(equalTo: view.safeAreaLayoutGuide.widthAnchor, constant: -32)
        wide.priority = .defaultHigh
        NSLayoutConstraint.activate([stack.centerXAnchor.constraint(equalTo: view.centerXAnchor), stack.bottomAnchor.constraint(equalTo: view.safeAreaLayoutGuide.bottomAnchor, constant: -16), stack.widthAnchor.constraint(lessThanOrEqualToConstant: 440), wide])
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        preview?.frame = view.bounds
        guard let connection = preview?.connection else { return }
        if #available(iOS 17, *) {
            if let angle = (turning as? AVCaptureDevice.RotationCoordinator)?.videoRotationAngleForHorizonLevelPreview, connection.isVideoRotationAngleSupported(angle) { connection.videoRotationAngle = angle }
        } else if let way = view.window?.windowScene?.interfaceOrientation, let turned = AVCaptureVideoOrientation(rawValue: way.rawValue), connection.isVideoOrientationSupported {
            connection.videoOrientation = turned
        }
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        Task.detached { [session] in session.startRunning() }
    }

    func metadataOutput(_ output: AVCaptureMetadataOutput, didOutput objects: [AVMetadataObject], from connection: AVCaptureConnection) {
        if let text = objects.lazy.compactMap({ ($0 as? AVMetadataMachineReadableCodeObject)?.stringValue }).first { finish(text) }
    }

    private func finish(_ text: String?) {
        guard let done else { return }
        self.done = nil
        Task.detached { [session] in session.stopRunning() }
        dismiss(animated: true) { done.resume(returning: text) }
    }
}
