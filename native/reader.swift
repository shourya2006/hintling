// A small Mac helper. It tells the app which program is in front and,
// only when asked, reads the text in that program's window.
// Everything happens on this Mac: pictures are never saved or sent anywhere.
//
// Commands (one per line):
//   read              read the window in front
//   zoom x y w h      read one part of the last picture again, twice as big
//   picture <file>    read a saved picture instead, for testing
//   warm              load the text reader early, because the first use is slow
//   allowed | ask     check or ask for Screen Recording permission
//   quit

import AppKit
import ScreenCaptureKit
import Vision

func send(_ value: [String: Any]) {
    guard let data = try? JSONSerialization.data(withJSONObject: value) else { return }
    FileHandle.standardOutput.write(data + Data([10]))
}

// the last picture stays in memory only, so a part of it can be read again
var lastImage: CGImage?

func enlarge(_ image: CGImage) -> CGImage? {
    let context = CGContext(
        data: nil, width: image.width * 2, height: image.height * 2, bitsPerComponent: 8, bytesPerRow: 0,
        space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)
    context?.interpolationQuality = .high
    context?.draw(image, in: CGRect(x: 0, y: 0, width: image.width * 2, height: image.height * 2))
    return context?.makeImage()
}

func zoom(_ numbers: [Double]) {
    guard numbers.count == 4, let image = lastImage,
          let part = image.cropping(to: CGRect(x: numbers[0], y: numbers[1], width: numbers[2], height: numbers[3])),
          let big = enlarge(part), var result = try? readText(big) else {
        send(["type": "text", "error": "no-picture"])
        return
    }
    // back to positions in the full picture
    let words = (result["words"] as? [[String: Any]] ?? []).map { word -> [String: Any] in
        var word = word
        word["x"] = (word["x"] as! Double) / 2 + max(0, numbers[0])
        word["y"] = (word["y"] as! Double) / 2 + max(0, numbers[1])
        word["w"] = (word["w"] as! Double) / 2
        word["h"] = (word["h"] as! Double) / 2
        return word
    }
    result["words"] = words
    result["type"] = "text"
    send(result)
}

func readText(_ image: CGImage) throws -> [String: Any] {
    let request = VNRecognizeTextRequest()
    request.recognitionLevel = .accurate
    // code is not English, so don't let it "fix" the spelling
    request.usesLanguageCorrection = false
    request.recognitionLanguages = ["en-US"]
    try VNImageRequestHandler(cgImage: image).perform([request])

    let width = Double(image.width), height = Double(image.height)
    let words: [[String: Any]] = (request.results ?? []).compactMap { found in
        guard let best = found.topCandidates(1).first else { return nil }
        let box = found.boundingBox
        return [
            "text": best.string,
            "x": box.minX * width,
            "y": (1 - box.maxY) * height,
            "w": box.width * width,
            "h": box.height * height
        ]
    }
    return ["width": width, "height": height, "words": words]
}

func readFrontWindow() async {
    guard CGPreflightScreenCaptureAccess() else {
        send(["type": "text", "error": "no-permission"])
        return
    }
    guard let app = NSWorkspace.shared.frontmostApplication else {
        send(["type": "text", "error": "no-window"])
        return
    }
    do {
        let content = try await SCShareableContent.excludingDesktopWindows(true, onScreenWindowsOnly: true)
        // the biggest normal window of the app in front
        let window = content.windows
            .filter { $0.owningApplication?.processID == app.processIdentifier && $0.windowLayer == 0 }
            .max { $0.frame.width * $0.frame.height < $1.frame.width * $1.frame.height }
        guard let window else {
            send(["type": "text", "error": "no-window"])
            return
        }
        let setup = SCStreamConfiguration()
        setup.width = Int(window.frame.width * 2)
        setup.height = Int(window.frame.height * 2)
        setup.showsCursor = false
        let filter = SCContentFilter(desktopIndependentWindow: window)
        let image = try await SCScreenshotManager.captureImage(contentFilter: filter, configuration: setup)
        lastImage = image
        var result = try readText(image)
        result["type"] = "text"
        result["app"] = app.bundleIdentifier ?? ""
        result["title"] = window.title ?? ""
        result["frame"] = [
            "x": Double(window.frame.minX), "y": Double(window.frame.minY),
            "w": Double(window.frame.width), "h": Double(window.frame.height)
        ]
        send(result)
    } catch {
        send(["type": "text", "error": error.localizedDescription])
    }
}

func sendApp(_ app: NSRunningApplication?) {
    guard let app else { return }
    send(["type": "app", "app": app.bundleIdentifier ?? "", "name": app.localizedName ?? ""])
}

func warmUp() {
    let image = NSImage(size: NSSize(width: 200, height: 40), flipped: false) { area in
        NSColor.white.setFill()
        area.fill()
        ("def warm(up):" as NSString).draw(at: NSPoint(x: 10, y: 10), withAttributes: [.font: NSFont.systemFont(ofSize: 16)])
        return true
    }
    if let picture = image.cgImage(forProposedRect: nil, context: nil, hints: nil) { _ = try? readText(picture) }
}

func readPicture(_ path: String) {
    guard let picture = NSImage(contentsOfFile: path),
          let image = picture.cgImage(forProposedRect: nil, context: nil, hints: nil),
          var result = try? readText(image) else {
        send(["type": "text", "error": "no-picture"])
        return
    }
    lastImage = image
    result["type"] = "text"
    send(result)
}

let watcher = NSWorkspace.shared.notificationCenter.addObserver(
    forName: NSWorkspace.didActivateApplicationNotification, object: nil, queue: .main
) { note in
    sendApp(note.userInfo?[NSWorkspace.applicationUserInfoKey] as? NSRunningApplication)
}
sendApp(NSWorkspace.shared.frontmostApplication)

Thread.detachNewThread {
    while let line = readLine() {
        let parts = line.split(separator: " ", maxSplits: 1).map(String.init)
        let rest = parts.count > 1 ? parts[1] : ""
        switch parts.first {
        case "read": Task { await readFrontWindow() }
        case "zoom": zoom(rest.split(separator: " ").compactMap { Double($0) })
        case "picture": readPicture(rest)
        case "warm": warmUp()
        case "allowed": send(["type": "allowed", "allowed": CGPreflightScreenCaptureAccess()])
        case "ask": send(["type": "allowed", "allowed": CGRequestScreenCaptureAccess()])
        default: exit(0)
        }
    }
    // the app has closed
    exit(0)
}
RunLoop.main.run()
