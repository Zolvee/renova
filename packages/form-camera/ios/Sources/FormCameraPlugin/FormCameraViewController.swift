import AVFoundation
import AudioToolbox
import ImageIO
import UIKit
import Vision

final class FormCameraViewController: UIViewController, AVCaptureVideoDataOutputSampleBufferDelegate
{

  // MARK: - Camera
  private let session = AVCaptureSession()
  private var previewLayer: AVCaptureVideoPreviewLayer?
  private var videoOutputConnection: AVCaptureConnection?

  var cameraPosition: AVCaptureDevice.Position = .front

  // MARK: - Vision
  private let poseRequest: VNDetectHumanBodyPoseRequest = {
    let r = VNDetectHumanBodyPoseRequest()
    return r
  }()
  private let sequenceHandler = VNSequenceRequestHandler()

  // MARK: - Timing
  private var lastFrameTime: CFTimeInterval = 0
  private let minFrameInterval: CFTimeInterval = 1.0 / 20.0  // ~20 fps max for stability

  // MARK: - Overlay
  private let skeletonLayer = CAShapeLayer()
  private let pointsLayer = CAShapeLayer()
  private let requiredPointsLayer = CAShapeLayer()
  private let reticleLayer = CAShapeLayer()

  // MARK: - UI
  private let hudBlur = UIVisualEffectView(effect: UIBlurEffect(style: .systemMaterialDark))
  private let hudPip = UIView()
  private let hudTitle = UILabel()
  private let hudSubtitle = UILabel()
  private let repLabel = UILabel()

  private let topBlur = UIVisualEffectView(effect: UIBlurEffect(style: .systemMaterialDark))
  private let exerciseControl = UISegmentedControl(items: ["Squat", "Deadlift", "Press"])
  private let viewControl = UISegmentedControl(items: ["Front", "Side"])
  private let audioControl = UISegmentedControl(items: ["Off", "Beep", "Voice"])

  // MARK: - Selection
  private enum ExerciseKey: Int {
    case squat = 0
    case deadlift = 1
    case press = 2
  }
  private enum ViewAngleKey: Int {
    case front = 0
    case side = 1
  }
  private enum Side { case left, right }

  private var selectedExercise: ExerciseKey = .squat { didSet { resetRuntime() } }
  private var selectedView: ViewAngleKey = .front { didSet { resetRuntime() } }

  // MARK: - Audio / Voice / Haptics
  private enum AudioMode: Int {
    case off = 0
    case beep = 1
    case voice = 2
  }
  private var audioMode: AudioMode = .beep

  private enum Cue { case lock, tick, go, rep, warn, resume, success }
  private let speech = AVSpeechSynthesizer()
  private let notifyHaptic = UINotificationFeedbackGenerator()
  private let impactHaptic = UIImpactFeedbackGenerator(style: .medium)
  private var players: [Cue: AVAudioPlayer] = [:]

  // Keep voice from spamming
  private var lastSpokenKey: String?
  private var lastSpeakAt: CFTimeInterval = 0
  private let speakCooldown: CFTimeInterval = 0.85

  private var lastWarnCueAt: CFTimeInterval = 0
  private let warnCueCooldown: CFTimeInterval = 1.0

  private func configureAudioSessionIfNeeded() {
    guard audioMode != .off else { return }
    do {
      try AVAudioSession.sharedInstance().setCategory(.playback, options: [.mixWithOthers])
      try AVAudioSession.sharedInstance().setActive(true)
    } catch {}
  }

  private func loadBundledSound(_ cue: Cue, file: String) {
    guard let url = Bundle.main.url(forResource: file, withExtension: nil) else { return }
    do {
      let p = try AVAudioPlayer(contentsOf: url)
      p.prepareToPlay()
      players[cue] = p
    } catch {}
  }

  private func loadSoundsIfAvailable() {}

  private func speak(_ text: String, key: String) {
    guard audioMode == .voice else { return }
    let now = CACurrentMediaTime()
    if key == lastSpokenKey, now - lastSpeakAt < speakCooldown { return }
    if now - lastSpeakAt < speakCooldown { return }

    lastSpokenKey = key
    lastSpeakAt = now

    if speech.isSpeaking { speech.stopSpeaking(at: .immediate) }
    let u = AVSpeechUtterance(string: text)
    u.rate = 0.52
    u.voice = AVSpeechSynthesisVoice(language: "en-US")
    speech.speak(u)
  }

  private func play(_ cue: Cue) {
    guard audioMode != .off else { return }

    if cue == .warn {
      let now = CACurrentMediaTime()
      if now - lastWarnCueAt < warnCueCooldown { return }
      lastWarnCueAt = now
    }

    if audioMode == .voice {
      switch cue {
      case .lock: speak("Locked.", key: "cue.lock")
      case .tick: break
      case .go: speak("Go.", key: "cue.go")
      case .rep: break
      case .warn: speak("Hold.", key: "cue.warn")
      case .resume: speak("Back.", key: "cue.resume")
      case .success: break
      }
    } else {
      if let p = players[cue] {
        p.currentTime = 0
        p.play()
      } else {
        switch cue {
        case .lock: AudioServicesPlaySystemSound(1108)
        case .tick: AudioServicesPlaySystemSound(1104)
        case .go: AudioServicesPlaySystemSound(1114)
        case .rep: AudioServicesPlaySystemSound(1113)
        case .warn: AudioServicesPlaySystemSound(1053)
        case .resume: AudioServicesPlaySystemSound(1108)
        case .success: AudioServicesPlaySystemSound(1114)
        }
      }
    }

    switch cue {
    case .warn:
      notifyHaptic.notificationOccurred(.warning)
    case .go, .lock, .resume, .success:
      notifyHaptic.notificationOccurred(.success)
    case .tick:
      impactHaptic.impactOccurred(intensity: 0.55)
    case .rep:
      impactHaptic.impactOccurred(intensity: 0.9)
    }
  }

  // MARK: - Modes
  private enum Mode { case setup, active }
  private var mode: Mode = .setup

  private var countdownTimer: DispatchSourceTimer?
  private var countdownValue: Int = 0

  private var activePaused: Bool = false
  private var lostBeganAt: CFTimeInterval?
  private let lostGrace: CFTimeInterval = 0.70
  private let resumeStableRequired: CFTimeInterval = 0.25
  private var resumeStableBeganAt: CFTimeInterval?

  private var stableBeganAt: CFTimeInterval?
  private let stableRequired: CFTimeInterval = 0.55

  // MARK: - Rep runtime
  private var repCount: Int = 0
  private var inBottom: Bool = false
  private var repStarted: Bool = false

  // MARK: - Frame hints
  private var lastFrameHint: String?
  private var frameHintFirstSeenAt: CFTimeInterval = 0
  private var frameHintLastAppliedAt: CFTimeInterval = 0
  private let frameHintDebounce: CFTimeInterval = 0.30
  private let frameHintMinInterval: CFTimeInterval = 0.65

  // MARK: - Tracking Stabilizer
  private final class PoseStabilizer {
    struct State {
      var p: CGPoint
      var lastSeen: CFTimeInterval
      var lastGood: CFTimeInterval
    }

    private(set) var states: [VNHumanBodyPoseObservation.JointName: State] = [:]
    private(set) var lastBBox: CGRect?
    private var glitchCount: Int = 0

    var smoothingAlpha: CGFloat = 0.30
    var holdLastFor: CFTimeInterval = 0.20
    var maxSpeedPxPerSec: CGFloat = 1400
    var maxTeleportPx: CGFloat = 110
    var bboxJumpFrac: CGFloat = 0.45
    var bboxAreaRatioMax: CGFloat = 3.2

    func reset() {
      states.removeAll()
      lastBBox = nil
      glitchCount = 0
    }

    func update(
      joints: [VNHumanBodyPoseObservation.JointName],
      raw: [VNHumanBodyPoseObservation.JointName: VNRecognizedPoint],
      convert: (VNRecognizedPoint) -> CGPoint?,
      now: CFTimeInterval,
      dt: CFTimeInterval,
      viewBounds: CGRect
    ) -> [VNHumanBodyPoseObservation.JointName: CGPoint] {
      var out: [VNHumanBodyPoseObservation.JointName: CGPoint] = [:]

      for j in joints {
        let rp = raw[j]
        if let rp, rp.confidence >= 0.14, let disp0 = convert(rp) {
          let disp = CGPoint(
            x: disp0.x.isFinite ? disp0.x : 0,
            y: disp0.y.isFinite ? disp0.y : 0
          )

          let extended = viewBounds.insetBy(
            dx: -viewBounds.width * 0.20, dy: -viewBounds.height * 0.20)
          if !extended.contains(disp) {
            if let s = states[j], now - s.lastGood <= holdLastFor {
              out[j] = s.p
            }
            continue
          }

          if var s = states[j] {
            let dist = hypot(disp.x - s.p.x, disp.y - s.p.y)
            if dist > maxTeleportPx && rp.confidence < 0.80 {
              out[j] = s.p
              s.lastSeen = now
              states[j] = s
              continue
            }

            let maxDist = max(18, maxSpeedPxPerSec * CGFloat(max(dt, 0.016)))
            var target = disp
            if dist > maxDist {
              let t = maxDist / dist
              target = CGPoint(x: s.p.x + (disp.x - s.p.x) * t, y: s.p.y + (disp.y - s.p.y) * t)
            }

            let sm = CGPoint(
              x: s.p.x + (target.x - s.p.x) * smoothingAlpha,
              y: s.p.y + (target.y - s.p.y) * smoothingAlpha
            )

            s.p = sm
            s.lastSeen = now
            s.lastGood = now
            states[j] = s
            out[j] = sm
          } else {
            states[j] = State(p: disp, lastSeen: now, lastGood: now)
            out[j] = disp
          }
        } else {
          if let s = states[j], now - s.lastGood <= holdLastFor {
            out[j] = s.p
          }
        }
      }

      let bboxJoints: [VNHumanBodyPoseObservation.JointName] = [
        .leftHip, .rightHip, .leftKnee, .rightKnee, .leftAnkle, .rightAnkle, .root, .neck,
      ]
      let pts = bboxJoints.compactMap { out[$0] }
      if pts.count >= 4 {
        var minX = CGFloat.greatestFiniteMagnitude
        var maxX = -CGFloat.greatestFiniteMagnitude
        var minY = CGFloat.greatestFiniteMagnitude
        var maxY = -CGFloat.greatestFiniteMagnitude
        for p in pts {
          minX = min(minX, p.x)
          maxX = max(maxX, p.x)
          minY = min(minY, p.y)
          maxY = max(maxY, p.y)
        }
        let bbox = CGRect(x: minX, y: minY, width: max(1, maxX - minX), height: max(1, maxY - minY))

        if let last = lastBBox {
          let dx = abs(bbox.midX - last.midX)
          let dy = abs(bbox.midY - last.midY)
          let jumpBad =
            (dx > viewBounds.width * bboxJumpFrac) || (dy > viewBounds.height * bboxJumpFrac)

          let area = bbox.width * bbox.height
          let lastArea = last.width * last.height
          let ratio = max(area / max(lastArea, 1), lastArea / max(area, 1))
          let areaBad = ratio > bboxAreaRatioMax

          if jumpBad || areaBad {
            glitchCount += 1
          } else {
            glitchCount = max(0, glitchCount - 1)
          }

          if glitchCount >= 3 {
            reset()
            return [:]
          }
        }
        lastBBox = bbox
      } else {
        glitchCount = min(5, glitchCount + 1)
        if glitchCount >= 5 {
          reset()
          return [:]
        }
      }

      return out
    }
  }

  private let stabilizer = PoseStabilizer()
  private var lastUpdateAt: CFTimeInterval?

  // MARK: - Issue gating
  private enum IssueKey: String { case depth, knees, chest, uneven, tracking }
  private var issueFrames: [IssueKey: Int] = [:]
  private let issueFrameThreshold = 6
  private var lastSpokenIssueAt: [IssueKey: CFTimeInterval] = [:]
  private let issueSpeakCooldown: CFTimeInterval = 1.25

  private func bumpIssue(_ key: IssueKey) -> Bool {
    issueFrames[key, default: 0] += 1
    return issueFrames[key, default: 0] >= issueFrameThreshold
  }

  private func clearIssue(_ key: IssueKey) {
    issueFrames[key] = 0
  }

  private func canSpeakIssue(_ key: IssueKey) -> Bool {
    let now = CACurrentMediaTime()
    let last = lastSpokenIssueAt[key] ?? 0
    if now - last < issueSpeakCooldown { return false }
    lastSpokenIssueAt[key] = now
    return true
  }

  // MARK: - Lifecycle
  override func viewDidLoad() {
    super.viewDidLoad()
    view.backgroundColor = .black

    configureAudioSessionIfNeeded()
    loadSoundsIfAvailable()

    notifyHaptic.prepare()
    impactHaptic.prepare()

    setupCloseButton()
    setupTopControls()
    setupHUD()
    setupOverlayLayers()
    authorizeAndSetupCamera()

    setHUD(level: .bad, title: "Set camera", subtitle: cameraSetupHint())
  }

  override func viewDidLayoutSubviews() {
    super.viewDidLayoutSubviews()
    previewLayer?.frame = view.bounds

    skeletonLayer.frame = view.bounds
    pointsLayer.frame = view.bounds
    requiredPointsLayer.frame = view.bounds
    reticleLayer.frame = view.bounds
    updateReticlePath()
  }

  override func viewWillDisappear(_ animated: Bool) {
    super.viewWillDisappear(animated)
    stopCountdown()
    if session.isRunning { session.stopRunning() }
  }

  deinit {
    stopCountdown()
    if session.isRunning { session.stopRunning() }
  }

  // MARK: - UI setup
  private func setupCloseButton() {
    let btn = UIButton(type: .system)
    btn.setTitle("Close", for: .normal)
    btn.tintColor = .white
    btn.backgroundColor = UIColor(white: 0.10, alpha: 0.65)
    btn.layer.cornerRadius = 12
    btn.contentEdgeInsets = UIEdgeInsets(top: 10, left: 14, bottom: 10, right: 14)
    btn.addTarget(self, action: #selector(closeTapped), for: .touchUpInside)

    btn.translatesAutoresizingMaskIntoConstraints = false
    view.addSubview(btn)

    NSLayoutConstraint.activate([
      btn.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor, constant: 12),
      btn.leadingAnchor.constraint(equalTo: view.leadingAnchor, constant: 12),
    ])
  }

  private func setupTopControls() {
    topBlur.layer.cornerRadius = 16
    topBlur.clipsToBounds = true
    topBlur.layer.borderWidth = 1
    topBlur.layer.borderColor = UIColor.white.withAlphaComponent(0.10).cgColor

    exerciseControl.selectedSegmentIndex = ExerciseKey.squat.rawValue
    exerciseControl.addTarget(self, action: #selector(exerciseChanged), for: .valueChanged)

    viewControl.selectedSegmentIndex = ViewAngleKey.front.rawValue
    viewControl.addTarget(self, action: #selector(viewChanged), for: .valueChanged)

    audioControl.selectedSegmentIndex = AudioMode.beep.rawValue
    audioControl.addTarget(self, action: #selector(audioChanged), for: .valueChanged)

    let row = UIStackView(arrangedSubviews: [exerciseControl, viewControl, audioControl])
    row.axis = .vertical
    row.spacing = 10

    topBlur.contentView.addSubview(row)
    row.translatesAutoresizingMaskIntoConstraints = false

    topBlur.translatesAutoresizingMaskIntoConstraints = false
    view.addSubview(topBlur)

    NSLayoutConstraint.activate([
      topBlur.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor, constant: 12),
      topBlur.centerXAnchor.constraint(equalTo: view.centerXAnchor),
      topBlur.widthAnchor.constraint(lessThanOrEqualTo: view.widthAnchor, multiplier: 0.82),

      row.leadingAnchor.constraint(equalTo: topBlur.contentView.leadingAnchor, constant: 12),
      row.trailingAnchor.constraint(equalTo: topBlur.contentView.trailingAnchor, constant: -12),
      row.topAnchor.constraint(equalTo: topBlur.contentView.topAnchor, constant: 12),
      row.bottomAnchor.constraint(equalTo: topBlur.contentView.bottomAnchor, constant: -12),
    ])
  }

  private func setupHUD() {
    hudBlur.layer.cornerRadius = 18
    hudBlur.clipsToBounds = true
    hudBlur.layer.borderWidth = 1
    hudBlur.layer.borderColor = UIColor.white.withAlphaComponent(0.10).cgColor

    hudPip.layer.cornerRadius = 6
    hudPip.backgroundColor = UIColor.systemRed.withAlphaComponent(0.9)

    hudTitle.textColor = .white
    hudTitle.font = .systemFont(ofSize: 18, weight: .semibold)
    hudTitle.numberOfLines = 1

    hudSubtitle.textColor = UIColor.white.withAlphaComponent(0.82)
    hudSubtitle.font = .systemFont(ofSize: 13, weight: .medium)
    hudSubtitle.numberOfLines = 2

    repLabel.textColor = UIColor.white.withAlphaComponent(0.95)
    repLabel.font = .systemFont(ofSize: 13, weight: .semibold)
    repLabel.textAlignment = .right

    let stack = UIStackView(arrangedSubviews: [hudTitle, hudSubtitle])
    stack.axis = .vertical
    stack.spacing = 4
    stack.alignment = .fill

    let headerRow = UIStackView(arrangedSubviews: [hudPip, stack, repLabel])
    headerRow.axis = .horizontal
    headerRow.spacing = 10
    headerRow.alignment = .center

    hudBlur.contentView.addSubview(headerRow)
    headerRow.translatesAutoresizingMaskIntoConstraints = false

    hudBlur.translatesAutoresizingMaskIntoConstraints = false
    view.addSubview(hudBlur)

    NSLayoutConstraint.activate([
      hudBlur.bottomAnchor.constraint(
        equalTo: view.safeAreaLayoutGuide.bottomAnchor, constant: -16),
      hudBlur.centerXAnchor.constraint(equalTo: view.centerXAnchor),
      hudBlur.widthAnchor.constraint(lessThanOrEqualTo: view.widthAnchor, multiplier: 0.92),

      headerRow.leadingAnchor.constraint(equalTo: hudBlur.contentView.leadingAnchor, constant: 14),
      headerRow.trailingAnchor.constraint(
        equalTo: hudBlur.contentView.trailingAnchor, constant: -14),
      headerRow.topAnchor.constraint(equalTo: hudBlur.contentView.topAnchor, constant: 12),
      headerRow.bottomAnchor.constraint(equalTo: hudBlur.contentView.bottomAnchor, constant: -12),

      hudPip.widthAnchor.constraint(equalToConstant: 12),
      hudPip.heightAnchor.constraint(equalToConstant: 12),
      repLabel.widthAnchor.constraint(greaterThanOrEqualToConstant: 54),
    ])

    setRepText()
  }

  private enum HUDLevel { case good, warn, bad }

  private func setHUD(level: HUDLevel, title: String, subtitle: String) {
    hudTitle.text = title
    hudSubtitle.text = subtitle

    let pipColor: UIColor
    let borderColor: UIColor
    let strokeColor: UIColor

    switch level {
    case .good:
      pipColor = UIColor.systemGreen.withAlphaComponent(0.95)
      borderColor = UIColor.systemGreen.withAlphaComponent(0.22)
      strokeColor = UIColor.systemGreen.withAlphaComponent(0.92)
    case .warn:
      pipColor = UIColor.systemYellow.withAlphaComponent(0.95)
      borderColor = UIColor.systemYellow.withAlphaComponent(0.22)
      strokeColor = UIColor.systemYellow.withAlphaComponent(0.90)
    case .bad:
      pipColor = UIColor.systemRed.withAlphaComponent(0.95)
      borderColor = UIColor.systemRed.withAlphaComponent(0.22)
      strokeColor = UIColor.white.withAlphaComponent(0.22)
    }

    hudPip.backgroundColor = pipColor
    hudBlur.layer.borderColor = borderColor.cgColor
    reticleLayer.strokeColor = strokeColor.cgColor
    skeletonLayer.strokeColor = strokeColor.cgColor
  }

  private func setRepText() {
    repLabel.text = repCount > 0 ? "Reps \(repCount)" : ""
  }

  @objc private func closeTapped() { dismiss(animated: true) }

  @objc private func exerciseChanged() {
    selectedExercise = ExerciseKey(rawValue: exerciseControl.selectedSegmentIndex) ?? .squat
  }

  @objc private func viewChanged() {
    selectedView = ViewAngleKey(rawValue: viewControl.selectedSegmentIndex) ?? .front
  }

  @objc private func audioChanged() {
    audioMode = AudioMode(rawValue: audioControl.selectedSegmentIndex) ?? .beep
    configureAudioSessionIfNeeded()
  }

  private func resetRuntime() {
    mode = .setup
    activePaused = false
    lostBeganAt = nil
    resumeStableBeganAt = nil
    stableBeganAt = nil
    stopCountdown()

    repCount = 0
    inBottom = false
    repStarted = false
    setRepText()

    lastFrameHint = nil
    frameHintFirstSeenAt = 0
    frameHintLastAppliedAt = 0

    issueFrames.removeAll()
    lastSpokenIssueAt.removeAll()

    stabilizer.reset()
    lastUpdateAt = nil
    lastMotionPose.removeAll()

    setHUD(level: .bad, title: "Set camera", subtitle: cameraSetupHint())
  }

  private func cameraSetupHint() -> String {
    let base: String
    switch selectedView {
    case .front:
      base = "Front: full body visible."
    case .side:
      base = "Side: phone ~hip height, ~8–10 ft away."
    }
    switch selectedExercise {
    case .squat: return "\(base) Squat: hips + ankles in frame."
    case .deadlift: return "\(base) Deadlift: shoulders + hips + ankles in frame."
    case .press: return "\(base) Press: wrists + elbows + shoulders in frame."
    }
  }

  // MARK: - Overlay
  private func setupOverlayLayers() {
    reticleLayer.strokeColor = UIColor.white.withAlphaComponent(0.22).cgColor
    reticleLayer.fillColor = UIColor.clear.cgColor
    reticleLayer.lineWidth = 2
    reticleLayer.lineCap = .round
    reticleLayer.lineJoin = .round

    skeletonLayer.strokeColor = UIColor.systemGreen.withAlphaComponent(0.92).cgColor
    skeletonLayer.lineWidth = 3
    skeletonLayer.fillColor = UIColor.clear.cgColor
    skeletonLayer.lineCap = .round
    skeletonLayer.lineJoin = .round
    skeletonLayer.shadowColor = UIColor.systemGreen.cgColor
    skeletonLayer.shadowOpacity = 0.30
    skeletonLayer.shadowRadius = 10
    skeletonLayer.shadowOffset = .zero

    pointsLayer.fillColor = UIColor.white.withAlphaComponent(0.90).cgColor
    pointsLayer.strokeColor = UIColor.clear.cgColor

    requiredPointsLayer.fillColor = UIColor.systemCyan.withAlphaComponent(0.75).cgColor
    requiredPointsLayer.strokeColor = UIColor.clear.cgColor

    view.layer.addSublayer(reticleLayer)
    view.layer.addSublayer(skeletonLayer)
    view.layer.addSublayer(pointsLayer)
    view.layer.addSublayer(requiredPointsLayer)

    updateReticlePath()
  }

  private func updateReticlePath() {
    let b = view.bounds
    let r = b.insetBy(dx: b.width * 0.10, dy: b.height * 0.14)
    let corner: CGFloat = min(r.width, r.height) * 0.09
    let p = UIBezierPath()

    p.move(to: CGPoint(x: r.minX, y: r.minY + corner))
    p.addLine(to: CGPoint(x: r.minX, y: r.minY))
    p.addLine(to: CGPoint(x: r.minX + corner, y: r.minY))

    p.move(to: CGPoint(x: r.maxX - corner, y: r.minY))
    p.addLine(to: CGPoint(x: r.maxX, y: r.minY))
    p.addLine(to: CGPoint(x: r.maxX, y: r.minY + corner))

    p.move(to: CGPoint(x: r.maxX, y: r.maxY - corner))
    p.addLine(to: CGPoint(x: r.maxX, y: r.maxY))
    p.addLine(to: CGPoint(x: r.maxX - corner, y: r.maxY))

    p.move(to: CGPoint(x: r.minX + corner, y: r.maxY))
    p.addLine(to: CGPoint(x: r.minX, y: r.maxY))
    p.addLine(to: CGPoint(x: r.minX, y: r.maxY - corner))

    reticleLayer.path = p.cgPath
  }

  // MARK: - Camera setup
  private func authorizeAndSetupCamera() {
    switch AVCaptureDevice.authorizationStatus(for: .video) {
    case .authorized:
      setupCamera()
    case .notDetermined:
      AVCaptureDevice.requestAccess(for: .video) { granted in
        DispatchQueue.main.async {
          if granted {
            self.setupCamera()
          } else {
            self.setHUD(level: .bad, title: "Camera blocked", subtitle: "Enable Camera in Settings")
          }
        }
      }
    case .denied, .restricted:
      setHUD(level: .bad, title: "Camera blocked", subtitle: "Enable Camera in Settings")
    @unknown default:
      setHUD(level: .bad, title: "Camera error", subtitle: "Unknown permission state")
    }
  }

  private func setupCamera() {
    session.beginConfiguration()
    session.sessionPreset = .high

    let discovery = AVCaptureDevice.DiscoverySession(
      deviceTypes: [.builtInWideAngleCamera],
      mediaType: .video,
      position: cameraPosition
    )

    guard let device = discovery.devices.first else {
      session.commitConfiguration()
      setHUD(level: .bad, title: "No camera", subtitle: "Could not find a camera device")
      return
    }

    do {
      let input = try AVCaptureDeviceInput(device: device)
      if session.canAddInput(input) { session.addInput(input) }
    } catch {
      session.commitConfiguration()
      setHUD(level: .bad, title: "Camera error", subtitle: "Failed to create camera input")
      return
    }

    let videoOutput = AVCaptureVideoDataOutput()
    videoOutput.alwaysDiscardsLateVideoFrames = true
    videoOutput.videoSettings = [
      kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_420YpCbCr8BiPlanarFullRange
    ]
    videoOutput.setSampleBufferDelegate(self, queue: DispatchQueue(label: "formcamera.frames"))

    if session.canAddOutput(videoOutput) { session.addOutput(videoOutput) }
    if let c = videoOutput.connection(with: .video) {
      c.videoOrientation = .portrait
      if c.isVideoMirroringSupported {
        c.automaticallyAdjustsVideoMirroring = false
        c.isVideoMirrored = (cameraPosition == .front)
      }
      videoOutputConnection = c
    }

    session.commitConfiguration()

    let layer = AVCaptureVideoPreviewLayer(session: session)
    layer.videoGravity = .resizeAspectFill
    layer.frame = view.bounds

    if let c = layer.connection, c.isVideoMirroringSupported {
      c.automaticallyAdjustsVideoMirroring = false
      c.isVideoMirrored = (cameraPosition == .front)
      c.videoOrientation = .portrait
    }

    view.layer.insertSublayer(layer, at: 0)
    previewLayer = layer

    DispatchQueue.global(qos: .userInitiated).async { self.session.startRunning() }

    DispatchQueue.main.async {
      self.resetRuntime()
    }
  }

  // MARK: - Vision frame processing
  func captureOutput(
    _ output: AVCaptureOutput,
    didOutput sampleBuffer: CMSampleBuffer,
    from connection: AVCaptureConnection
  ) {
    let now = CACurrentMediaTime()
    if now - lastFrameTime < minFrameInterval { return }
    lastFrameTime = now

    do {
      try sequenceHandler.perform(
        [poseRequest], on: sampleBuffer, orientation: exifOrientationForCurrentConnection())
      guard let obs = poseRequest.results?.first as? VNHumanBodyPoseObservation else {
        DispatchQueue.main.async { self.onPoseLost() }
        return
      }
      let raw = try obs.recognizedPoints(.all)
      DispatchQueue.main.async { self.onPose(raw, now: now) }
    } catch {
      DispatchQueue.main.async { self.onPoseLost() }
    }
  }

  // MARK: - Orientation
  private func exifOrientationForCurrentConnection() -> CGImagePropertyOrientation {
    let isFront = (cameraPosition == .front)
    return isFront ? .leftMirrored : .right
  }

  // MARK: - Coordinate conversion
  private func toDisplayedPoint(_ p: VNRecognizedPoint) -> CGPoint? {
    guard let previewLayer else { return nil }

    let nx = min(max(CGFloat(p.location.x), 0), 1)
    let ny = min(max(CGFloat(p.location.y), 0), 1)

    let devicePoint = CGPoint(x: nx, y: CGFloat(1.0) - ny)
    let ptInPreview = previewLayer.layerPointConverted(fromCaptureDevicePoint: devicePoint)
    let ptInView = view.layer.convert(ptInPreview, from: previewLayer)
    if !ptInView.x.isFinite || !ptInView.y.isFinite { return nil }
    return ptInView
  }

  // MARK: - Joint sets
  private func jointsForExercise(_ ex: ExerciseKey) -> [VNHumanBodyPoseObservation.JointName] {
    switch ex {
    case .squat, .deadlift:
      return [
        .root, .neck,
        .leftShoulder, .rightShoulder,
        .leftHip, .rightHip,
        .leftKnee, .rightKnee,
        .leftAnkle, .rightAnkle,
      ]
    case .press:
      return [
        .root, .neck,
        .leftHip, .rightHip,
        .leftShoulder, .rightShoulder,
        .leftElbow, .rightElbow,
        .leftWrist, .rightWrist,
      ]
    }
  }

  private func requiredJointsForExercise(_ ex: ExerciseKey) -> [VNHumanBodyPoseObservation
    .JointName]
  {
    switch ex {
    case .squat, .deadlift:
      return [.leftHip, .rightHip, .leftKnee, .rightKnee, .leftAnkle, .rightAnkle]
    case .press:
      return [.leftShoulder, .rightShoulder, .leftElbow, .rightElbow, .leftWrist, .rightWrist]
    }
  }

  // MARK: - Pose lifecycle
  private func onPoseLost() {
    if mode == .active {
      setHUD(level: .warn, title: "Hold", subtitle: "Tracking lost — keep key joints visible")
      if !activePaused {
        activePaused = true
        play(.warn)
      }
      return
    }

    setHUD(level: .bad, title: "Set camera", subtitle: cameraSetupHint())
    stopCountdown()
    stableBeganAt = nil
  }

  private func onPose(
    _ raw: [VNHumanBodyPoseObservation.JointName: VNRecognizedPoint],
    now: CFTimeInterval
  ) {
    guard previewLayer != nil else { return }

    let dt = max(0.016, now - (lastUpdateAt ?? now))
    lastUpdateAt = now

    let allJoints = jointsForExercise(selectedExercise)
    let pts = stabilizer.update(
      joints: allJoints,
      raw: raw,
      convert: { self.toDisplayedPoint($0) },
      now: now,
      dt: dt,
      viewBounds: self.view.bounds
    )

    if pts.isEmpty {
      if mode == .active {
        setHUD(level: .warn, title: "Hold", subtitle: "Reacquiring tracking…")
        activePaused = true
        play(.warn)
      } else {
        setHUD(level: .warn, title: "Reacquiring", subtitle: "One sec…")
      }
      clearOverlayPaths()
      return
    }

    renderPose(with: pts)

    let required = requiredJointsForExercise(selectedExercise)
    let requiredCount = required.compactMap { pts[$0] }.count
    let hasCore = requiredCount >= max(4, required.count - 2)

    if !hasCore {
      if mode == .active {
        if lostBeganAt == nil { lostBeganAt = now }
        if now - (lostBeganAt ?? now) >= lostGrace {
          if !activePaused {
            activePaused = true
            setHUD(level: .warn, title: "Hold", subtitle: "Keep joints in frame")
            play(.warn)
            speak("Hold. Tracking lost.", key: "hold.tracking")
          }
        } else {
          setHUD(level: .warn, title: "Locked", subtitle: "Tracking…")
        }
      } else {
        stableBeganAt = nil
        stopCountdown()
        setHUD(level: .bad, title: "Set camera", subtitle: cameraSetupHint())
      }
      return
    }

    lostBeganAt = nil

    if mode == .active && activePaused {
      if resumeStableBeganAt == nil { resumeStableBeganAt = now }
      if now - (resumeStableBeganAt ?? now) >= resumeStableRequired {
        activePaused = false
        resumeStableBeganAt = nil
        setHUD(level: .good, title: "Back", subtitle: "Tracking resumed")
        play(.resume)
        speak("Back.", key: "resume.back")
      } else {
        setHUD(level: .warn, title: "Locked", subtitle: "Hold…")
      }
      return
    } else {
      resumeStableBeganAt = nil
    }

    if mode == .setup {
      if let hint = softFrameHint(corePoints: pts) {
        stableBeganAt = nil
        stopCountdown()
        applyFrameHint(hint)
        return
      }
    }

    if mode == .setup {
      if isStablePose(required, pts) {
        if stableBeganAt == nil { stableBeganAt = now }
        let elapsed = now - (stableBeganAt ?? now)
        if elapsed >= stableRequired {
          if countdownTimer == nil { startCountdown() }
        } else {
          setHUD(level: .warn, title: "Locked", subtitle: "Hold still…")
        }
      } else {
        stableBeganAt = nil
        stopCountdown()
        setHUD(level: .warn, title: "Locked", subtitle: "Hold still…")
      }
      return
    }

    switch selectedExercise {
    case .squat:
      let fb = evaluateSquat(pts)
      applyFeedback(fb)
    case .deadlift:
      let fb = evaluateDeadlift(pts)
      applyFeedback(fb)
    case .press:
      let fb = evaluatePress(pts)
      applyFeedback(fb)
    }
  }

  private func clearOverlayPaths() {
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    skeletonLayer.path = nil
    pointsLayer.path = nil
    requiredPointsLayer.path = nil
    CATransaction.commit()
  }

  // MARK: - Countdown (setup only)
  private func startCountdown() {
    stopCountdown()
    countdownValue = 3

    setHUD(level: .good, title: "Camera set", subtitle: "Starting in 3…")
    play(.lock)
    speak("Camera set.", key: "countdown.start")

    let timer = DispatchSource.makeTimerSource(queue: .main)
    timer.schedule(deadline: .now() + 0.85, repeating: 0.85)

    timer.setEventHandler { [weak self] in
      guard let self else { return }
      self.countdownValue -= 1

      if self.countdownValue <= 0 {
        self.stopCountdown()
        self.mode = .active
        self.activePaused = false
        self.repStarted = false
        self.inBottom = false
        self.issueFrames.removeAll()

        self.setHUD(level: .good, title: "Go", subtitle: "\(self.exerciseName()) tracking active")
        self.play(.go)
        self.speak("Go.", key: "go")
      } else {
        self.setHUD(
          level: .good, title: "Camera set", subtitle: "Starting in \(self.countdownValue)…")
        self.play(.tick)
      }
    }

    countdownTimer = timer
    timer.resume()
  }

  private func stopCountdown() {
    countdownTimer?.cancel()
    countdownTimer = nil
  }

  private func exerciseName() -> String {
    switch selectedExercise {
    case .squat: return "Squat"
    case .deadlift: return "Deadlift"
    case .press: return "Press"
    }
  }

  // MARK: - Frame hints (setup)
  private func applyFrameHint(_ hint: String) {
    let now = CACurrentMediaTime()

    if hint != lastFrameHint {
      lastFrameHint = hint
      frameHintFirstSeenAt = now
      return
    }

    if now - frameHintFirstSeenAt < frameHintDebounce { return }
    if now - frameHintLastAppliedAt < frameHintMinInterval { return }

    frameHintLastAppliedAt = now
    setHUD(level: .warn, title: "Adjust", subtitle: hint)
  }

  private func softFrameHint(corePoints: [VNHumanBodyPoseObservation.JointName: CGPoint]) -> String?
  {
    let b = view.bounds
    let marginX = b.width * 0.05
    let marginY = b.height * 0.06

    let keys = requiredJointsForExercise(selectedExercise)
    let pts = keys.compactMap { corePoints[$0] }
    guard pts.count >= 4 else { return nil }

    var minX = CGFloat.greatestFiniteMagnitude
    var maxX = -CGFloat.greatestFiniteMagnitude
    var minY = CGFloat.greatestFiniteMagnitude
    var maxY = -CGFloat.greatestFiniteMagnitude
    for p in pts {
      minX = min(minX, p.x)
      maxX = max(maxX, p.x)
      minY = min(minY, p.y)
      maxY = max(maxY, p.y)
    }

    if minX < marginX { return "Shift right a bit" }
    if maxX > b.width - marginX { return "Shift left a bit" }
    if maxY > b.height - (b.height * 0.035) {
      return "Tilt camera down slightly (keep feet visible)"
    }
    if minY < (b.height * 0.05) { return "Tilt camera up slightly" }

    let w = maxX - minX
    let h = maxY - minY
    if w > b.width * 0.95 || h > b.height * 0.95 { return "Step back a bit" }
    if w < b.width * 0.14 && h < b.height * 0.18 { return "Move a bit closer" }

    return nil
  }

  // MARK: - Stability (setup)
  private func isStablePose(
    _ required: [VNHumanBodyPoseObservation.JointName],
    _ pts: [VNHumanBodyPoseObservation.JointName: CGPoint]
  ) -> Bool {
    let threshold = max(4, view.bounds.width * 0.010)
    var sum: CGFloat = 0
    var n: CGFloat = 0

    for j in required {
      guard let p = pts[j] else { continue }
      if let last = lastMotionPose[j] {
        sum += hypot(p.x - last.x, p.y - last.y)
        n += 1
      }
      lastMotionPose[j] = p
    }

    guard n > 0 else { return false }
    return (sum / n) < threshold
  }

  // MARK: - Rendering
  private func renderPose(with pts: [VNHumanBodyPoseObservation.JointName: CGPoint]) {
    let lines = UIBezierPath()
    let dots = UIBezierPath()
    let requiredDots = UIBezierPath()

    func line(_ a: VNHumanBodyPoseObservation.JointName, _ b: VNHumanBodyPoseObservation.JointName)
    {
      guard let pa = pts[a], let pb = pts[b] else { return }
      lines.move(to: pa)
      lines.addLine(to: pb)
    }

    func dot(_ j: VNHumanBodyPoseObservation.JointName, r: CGFloat, into path: UIBezierPath) {
      guard let p = pts[j] else { return }
      path.append(UIBezierPath(ovalIn: CGRect(x: p.x - r, y: p.y - r, width: r * 2, height: r * 2)))
    }

    let edges: [(VNHumanBodyPoseObservation.JointName, VNHumanBodyPoseObservation.JointName)]
    let joints: [VNHumanBodyPoseObservation.JointName]
    let req: [VNHumanBodyPoseObservation.JointName]

    switch selectedExercise {
    case .squat, .deadlift:
      edges = [
        (.leftAnkle, .leftKnee), (.leftKnee, .leftHip),
        (.rightAnkle, .rightKnee), (.rightKnee, .rightHip),
        (.leftHip, .rightHip),
        (.root, .neck),
        (.leftShoulder, .rightShoulder),
        (.leftHip, .leftShoulder),
        (.rightHip, .rightShoulder),
      ]
      joints = jointsForExercise(selectedExercise)
      req = requiredJointsForExercise(selectedExercise) + [.root, .neck]

    case .press:
      edges = [
        (.leftShoulder, .leftElbow), (.leftElbow, .leftWrist),
        (.rightShoulder, .rightElbow), (.rightElbow, .rightWrist),
        (.leftShoulder, .rightShoulder),
        (.root, .neck),
        (.leftHip, .rightHip),
        (.leftHip, .leftShoulder),
        (.rightHip, .rightShoulder),
      ]
      joints = jointsForExercise(selectedExercise)
      req = requiredJointsForExercise(selectedExercise) + [.root, .neck]
    }

    for (a, b) in edges { line(a, b) }
    for j in joints { dot(j, r: 4.5, into: dots) }
    for j in req { dot(j, r: 7.0, into: requiredDots) }

    CATransaction.begin()
    CATransaction.setDisableActions(true)
    skeletonLayer.path = lines.cgPath
    pointsLayer.path = dots.cgPath
    requiredPointsLayer.path = requiredDots.cgPath
    CATransaction.commit()
  }

  // MARK: - Coaching & Evaluation (POSITIVE DRIVEN)

  private struct Feedback {
    let level: HUDLevel
    let title: String
    let subtitle: String
    let speakText: String?
    let speakKey: String?
    let beep: Cue?
  }

  private func applyFeedback(_ fb: Feedback) {
    setHUD(level: fb.level, title: fb.title, subtitle: fb.subtitle)
    if let cue = fb.beep { play(cue) }
    if let text = fb.speakText, let key = fb.speakKey { speak(text, key: key) }
  }

  private func angleDeg(a: CGPoint, b: CGPoint, c: CGPoint) -> CGFloat {
    let ab = CGVector(dx: a.x - b.x, dy: a.y - b.y)
    let cb = CGVector(dx: c.x - b.x, dy: c.y - b.y)
    let dot = ab.dx * cb.dx + ab.dy * cb.dy
    let mag = sqrt(ab.dx * ab.dx + ab.dy * ab.dy) * sqrt(cb.dx * cb.dx + cb.dy * cb.dy)
    guard mag > 0 else { return 0 }
    let cosv = max(-1, min(1, dot / mag))
    return acos(cosv) * 180 / .pi
  }

  private func pickBestLegSide(_ pts: [VNHumanBodyPoseObservation.JointName: CGPoint]) -> Side {
    let leftOK = (pts[.leftHip] != nil && pts[.leftKnee] != nil && pts[.leftAnkle] != nil)
    let rightOK = (pts[.rightHip] != nil && pts[.rightKnee] != nil && pts[.rightAnkle] != nil)
    if leftOK && !rightOK { return .left }
    if rightOK && !leftOK { return .right }
    let cx = view.bounds.midX
    let lx = pts[.leftKnee]?.x ?? cx
    let rx = pts[.rightKnee]?.x ?? cx
    return abs(lx - cx) >= abs(rx - cx) ? .left : .right
  }

  private func pickBestArmSide(_ pts: [VNHumanBodyPoseObservation.JointName: CGPoint]) -> Side {
    let leftOK = (pts[.leftShoulder] != nil && pts[.leftElbow] != nil && pts[.leftWrist] != nil)
    let rightOK = (pts[.rightShoulder] != nil && pts[.rightElbow] != nil && pts[.rightWrist] != nil)
    if leftOK && !rightOK { return .left }
    if rightOK && !leftOK { return .right }
    let cx = view.bounds.midX
    let lx = pts[.leftElbow]?.x ?? cx
    let rx = pts[.rightElbow]?.x ?? cx
    return abs(lx - cx) >= abs(rx - cx) ? .left : .right
  }

  // MARK: - 1. SQUAT (Positive Focus)
  private func evaluateSquat(_ pts: [VNHumanBodyPoseObservation.JointName: CGPoint]) -> Feedback {
    let side = pickBestLegSide(pts)
    let hip: VNHumanBodyPoseObservation.JointName = (side == .left) ? .leftHip : .rightHip
    let knee: VNHumanBodyPoseObservation.JointName = (side == .left) ? .leftKnee : .rightKnee
    let ankle: VNHumanBodyPoseObservation.JointName = (side == .left) ? .leftAnkle : .rightAnkle

    guard let h = pts[hip], let k = pts[knee], let a = pts[ankle] else {
      return Feedback(
        level: .warn, title: "Hold", subtitle: "Keep legs in frame", speakText: nil, speakKey: nil,
        beep: nil)
    }

    let kneeAng = angleDeg(a: h, b: k, c: a)

    // Forgiving Rep Hysteresis
    if !repStarted, kneeAng < 145 { repStarted = true }
    if kneeAng <= 130 { inBottom = true }

    // SUCCESS CONDITION
    if repStarted, inBottom, kneeAng >= 155 {
      repCount += 1
      setRepText()

      repStarted = false
      inBottom = false
      clearIssue(.knees)

      // Mastery Check
      if repCount == 3 {
        return Feedback(
          level: .good, title: "Mastered", subtitle: "Form is solid",
          speakText: "Three reps. Form is solid. You are ready to proceed.",
          speakKey: "squat.mastered", beep: .success
        )
      } else {
        return Feedback(
          level: .good, title: "Rep \(repCount)", subtitle: "Good work",
          speakText: "\(repCount)", speakKey: "squat.rep.\(repCount)", beep: .rep
        )
      }
    }

    // Safety Gating (Only extreme knee valgus)
    var kneesIn = false
    if repStarted, selectedView == .front,
      let lk = pts[.leftKnee], let rk = pts[.rightKnee], let la = pts[.leftAnkle],
      let ra = pts[.rightAnkle]
    {
      let kneeSpan = abs(lk.x - rk.x)
      let ankleSpan = abs(la.x - ra.x)
      if ankleSpan > 1 {
        kneesIn = (kneeSpan / ankleSpan) < 0.55
      }
    }

    if kneesIn {
      if bumpIssue(.knees), canSpeakIssue(.knees) {
        return Feedback(
          level: .warn, title: "Knees", subtitle: "Keep knees out", speakText: "Knees out.",
          speakKey: "squat.knees", beep: nil)
      }
    } else {
      clearIssue(.knees)
    }

    // Positive UI
    if inBottom {
      return Feedback(
        level: .good, title: "Deep enough", subtitle: "Drive up!", speakText: nil, speakKey: nil,
        beep: nil)
    } else if repStarted {
      return Feedback(
        level: .good, title: "Squatting", subtitle: "Looking good", speakText: nil, speakKey: nil,
        beep: nil)
    } else {
      return Feedback(
        level: .good, title: "Ready", subtitle: "Start when set", speakText: nil, speakKey: nil,
        beep: nil)
    }
  }

  // MARK: - 2. DEADLIFT (Positive Focus)
  private func evaluateDeadlift(_ pts: [VNHumanBodyPoseObservation.JointName: CGPoint]) -> Feedback
  {
    let side = pickBestLegSide(pts)
    let shoulder: VNHumanBodyPoseObservation.JointName =
      (side == .left) ? .leftShoulder : .rightShoulder
    let hip: VNHumanBodyPoseObservation.JointName = (side == .left) ? .leftHip : .rightHip
    let knee: VNHumanBodyPoseObservation.JointName = (side == .left) ? .leftKnee : .rightKnee

    guard let s = pts[shoulder], let h = pts[hip], let k = pts[knee] else {
      return Feedback(
        level: .warn, title: "Hold", subtitle: "Keep torso/legs in frame", speakText: nil,
        speakKey: nil, beep: nil)
    }

    // Measure the angle at the hip to detect the hinge
    let hipAng = angleDeg(a: s, b: h, c: k)

    if !repStarted, hipAng < 140 { repStarted = true }
    if repStarted, hipAng <= 110 { inBottom = true }

    // SUCCESS CONDITION
    if repStarted, inBottom, hipAng >= 160 {
      repCount += 1
      setRepText()

      repStarted = false
      inBottom = false

      if repCount == 3 {
        return Feedback(
          level: .good, title: "Mastered", subtitle: "Form is solid",
          speakText: "Three reps. Form is solid. You are ready to proceed.",
          speakKey: "dl.mastered", beep: .success
        )
      } else {
        return Feedback(
          level: .good, title: "Rep \(repCount)", subtitle: "Good work",
          speakText: "\(repCount)", speakKey: "dl.rep.\(repCount)", beep: .rep
        )
      }
    }

    // Positive UI
    if inBottom {
      return Feedback(
        level: .good, title: "Good hinge", subtitle: "Stand tall!", speakText: nil, speakKey: nil,
        beep: nil)
    } else if repStarted {
      return Feedback(
        level: .good, title: "Hinging", subtitle: "Looking good", speakText: nil, speakKey: nil,
        beep: nil)
    } else {
      return Feedback(
        level: .good, title: "Ready", subtitle: "Start when set", speakText: nil, speakKey: nil,
        beep: nil)
    }
  }

  // MARK: - 3. PRESS (Vertical Tracking Focus)
  private func evaluatePress(_ pts: [VNHumanBodyPoseObservation.JointName: CGPoint]) -> Feedback {
    let side = pickBestArmSide(pts)
    let shoulder: VNHumanBodyPoseObservation.JointName =
      (side == .left) ? .leftShoulder : .rightShoulder
    let elbow: VNHumanBodyPoseObservation.JointName = (side == .left) ? .leftElbow : .rightElbow
    let wrist: VNHumanBodyPoseObservation.JointName = (side == .left) ? .leftWrist : .rightWrist

    guard let s = pts[shoulder], let e = pts[elbow], let w = pts[wrist] else {
      return Feedback(
        level: .warn, title: "Hold", subtitle: "Keep arms in frame", speakText: nil, speakKey: nil,
        beep: nil)
    }

    // In iOS view coordinates, a smaller Y value means HIGHER up on the screen.
    // Calculate how high the wrist is ABOVE the shoulder
    let wristHeightAboveShoulder = s.y - w.y

    // Use the upper arm length as a dynamic reference so it works for anyone at any distance
    let armLength = hypot(s.x - e.x, s.y - e.y)
    let minArmLength = max(armLength, 20.0)  // prevent division by zero

    // Normalized height (e.g., 1.0 means wrist is one full arm-length above the shoulder)
    let pushRatio = wristHeightAboveShoulder / minArmLength

    // 1. Start the rep when the wrist moves upwards off the shoulders
    if !repStarted, pushRatio > 0.4 { repStarted = true }

    // 2. Lockout (Top of the press) - wrist is high above the shoulder/head
    // We reuse the `inBottom` boolean here to just mean "Reached the Top"
    if repStarted, pushRatio >= 1.3 { inBottom = true }

    // 3. SUCCESS CONDITION (Return to shoulders)
    // Wrist must come back down to shoulder level (pushRatio < 0.5)
    // AND your specific rule: Elbow drops back down to be roughly equal to the shoulder
    let elbowDropsDown = e.y >= s.y - (minArmLength * 0.3)

    if repStarted, inBottom, pushRatio < 0.5, elbowDropsDown {
      repCount += 1
      setRepText()

      repStarted = false
      inBottom = false  // reset for next rep

      if repCount == 3 {
        return Feedback(
          level: .good, title: "Mastered", subtitle: "Form is solid",
          speakText: "Three reps. Form is solid. You are ready to proceed.",
          speakKey: "press.mastered", beep: .success
        )
      } else {
        return Feedback(
          level: .good, title: "Rep \(repCount)", subtitle: "Good work",
          speakText: "\(repCount)", speakKey: "press.rep.\(repCount)", beep: .rep
        )
      }
    }

    // Positive UI
    if inBottom {
      return Feedback(
        level: .good, title: "Locked out", subtitle: "Bring it down", speakText: nil, speakKey: nil,
        beep: nil)
    } else if repStarted {
      return Feedback(
        level: .good, title: "Pressing", subtitle: "Push up!", speakText: nil, speakKey: nil,
        beep: nil)
    } else {
      return Feedback(
        level: .good, title: "Ready", subtitle: "Hands at shoulders", speakText: nil, speakKey: nil,
        beep: nil)
    }
  }  // MARK: - Setup-only stability cache

  private var lastMotionPose: [VNHumanBodyPoseObservation.JointName: CGPoint] = [:]
}
