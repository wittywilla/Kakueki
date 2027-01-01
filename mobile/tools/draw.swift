// Turns an SVG into a PNG. Used by art.mjs: swift draw.swift <svg> <height> <png> <opaque|clear>
import AppKit

let args = CommandLine.arguments
guard args.count == 5, let image = NSImage(contentsOfFile: args[1]), let height = Int(args[2]) else { fatalError("usage: draw.swift <svg> <height> <png> <opaque|clear>") }
let width = Int((Double(height) * image.size.width / image.size.height).rounded())
let opaque = args[4] == "opaque"
let context = CGContext(data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpace(name: CGColorSpace.sRGB)!,
                        bitmapInfo: (opaque ? CGImageAlphaInfo.noneSkipLast : .premultipliedLast).rawValue)!
NSGraphicsContext.current = NSGraphicsContext(cgContext: context, flipped: false)
image.draw(in: NSRect(x: 0, y: 0, width: width, height: height))
try NSBitmapImageRep(cgImage: context.makeImage()!).representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: args[3]))
