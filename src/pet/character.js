import * as THREE from 'three'
import { makeFur, wind } from './fur.js'
import { moods } from './moods.js'

const FUR = { root: '#04382f', tip: '#3fd0a6', streak: '#c6ffe6' }
const FEET = { root: '#d8492c', tip: '#ff9d78', streak: '#ffe2d2', shade: 0.6 }
const BROWS = { root: '#01211b', tip: '#0a5546' }

const rad = (deg) => (deg * Math.PI) / 180
const clamp = (v, low, high) => Math.min(high, Math.max(low, v))

// ---------- body shape ----------
const TALL = 0.94
const DEEP = 0.96
const widthAt = (y) => 1.03 - 0.09 * y

// how far forward the face is at (x, y)
const frontZ = (x, y) => {
    const vy = y / TALL
    const w = widthAt(vy)
    return DEEP * w * Math.sqrt(Math.max(0, 1 - vy * vy - (x / w) ** 2))
}

const makeBody = () => {
    const geometry = new THREE.SphereGeometry(1, 72, 54)
    const pos = geometry.attributes.position
    const nor = geometry.attributes.normal
    const n = new THREE.Vector3()

    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
        const w = widthAt(y)
        n.set(x / w, y / TALL, z / (w * DEEP)).normalize()
        pos.setXYZ(i, x * w, y * TALL, z * w * DEEP)
        nor.setXYZ(i, n.x, n.y, n.z)
    }
    return geometry
}

// ---------- eyes ----------
const eyeMaterial = () => new THREE.ShaderMaterial({
    uniforms: { uLook: { value: new THREE.Vector3(0, 0, 1) }, uPupil: { value: 1 } },
    vertexShader: `
        varying vec3 vP;
        void main() {
            vP = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
    fragmentShader: `
        uniform vec3 uLook;
        uniform float uPupil;
        varying vec3 vP;
        float spot(vec3 at, float size) {
            float a = acos(clamp(dot(vP, normalize(at)), -1.0, 1.0));
            return 1.0 - smoothstep(size - 0.03, size + 0.03, a);
        }
        void main() {
            float a = acos(clamp(dot(vP, normalize(uLook)), -1.0, 1.0));
            vec3 color = vec3(0.96, 0.95, 0.90) * (0.72 + 0.28 * smoothstep(-0.9, 0.7, vP.y));
            float iris = 1.0 - smoothstep(0.66, 0.70, a);
            vec3 irisColor = mix(vec3(0.62, 0.25, 0.04), vec3(0.16, 0.05, 0.01), smoothstep(0.42, 0.68, a));
            irisColor *= 0.75 + 0.6 * smoothstep(0.2, -0.6, vP.y);
            color = mix(color, irisColor, iris);
            color = mix(color, vec3(0.005, 0.01, 0.01), 1.0 - smoothstep(0.42 * uPupil - 0.03, 0.42 * uPupil + 0.03, a));
            color += spot(vec3(-0.36, 0.46, 0.85), 0.17) * 1.0;
            color += spot(vec3(0.30, -0.26, 0.90), 0.075) * 0.55;
            gl_FragColor = vec4(min(color, 1.0), 1.0);
            #include <colorspace_fragment>
        }`
})

// a curved line for a closed eye: ^ when happy, the other way up when asleep
const eyeLine = (bend, r) => {
    const points = []
    for (let i = 0; i <= 8; i++) {
        const t = i / 4 - 1
        const x = t * 0.19
        const y = bend * 0.1 * (0.5 - t * t)
        points.push(new THREE.Vector3(x, y, Math.sqrt((r * 1.32) ** 2 - x * x - y * y)))
    }
    const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 24, 0.021, 8)
    return new THREE.Mesh(tube, new THREE.MeshBasicMaterial({ color: '#021a15' }))
}

export class Character {
    constructor(canvas) {
        this.canvas = canvas
        this.still = matchMedia('(prefers-reduced-motion: reduce)').matches
        this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' })
        this.renderer.setClearColor(0x000000, 0)

        this.scene = new THREE.Scene()
        this.camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50)
        this.camera.position.set(0, 0.12, 7.1)

        this.mood = 'watching'
        this.now = { ...moods.watching, lookX: 0, lookY: 0 }
        this.cursor = [0, 0]
        this.push = new THREE.Vector3()
        this.pushSpeed = new THREE.Vector3()
        this.talkUntil = 0
        this.hopStart = -10
        this.blink = 0
        this.nextBlink = 2
        this.mouthSmile = null
        this.open = 0
        this.held = false
        this.squash = 0
        this.squashSpeed = 0
        this.spinStart = -10

        this.build()
        this.resize()
        this.last = performance.now()
        this.frame = this.frame.bind(this)
        requestAnimationFrame(this.frame)
    }

    build() {
        const EX = 0.33, EY = 0.15, R = 0.25
        const eyeZ = frontZ(EX, EY)
        const mouthY = -0.27

        this.root = new THREE.Group()
        this.head = new THREE.Group()
        this.root.add(this.head)
        this.scene.add(this.root)

        this.body = makeFur(makeBody(), {
            ...FUR, shells: 40, length: 0.27, density: 38,
            bare: [
                new THREE.Vector4(-EX, EY, eyeZ, 0.27),
                new THREE.Vector4(EX, EY, eyeZ, 0.27),
                new THREE.Vector4(0, mouthY, frontZ(0, mouthY), 0.2)
            ]
        })
        this.head.add(this.body)

        this.eyes = [-1, 1].map((side) => {
            const group = new THREE.Group()
            group.position.set(EX * side, EY, eyeZ - 0.12)

            const ball = new THREE.Mesh(new THREE.SphereGeometry(R, 40, 30), eyeMaterial())
            const lidShape = () => new THREE.SphereGeometry(R * 1.05, 36, 14, 0, Math.PI * 2, 0, Math.PI / 2)
            const lidFur = { ...FUR, shells: 10, length: 0.05, density: 52, droop: 0.1 }
            const upper = makeFur(lidShape(), lidFur)
            const lower = makeFur(lidShape().rotateX(Math.PI), lidFur)
            const lids = new THREE.Group()
            lids.add(upper, lower)
            group.add(ball, lids)

            const brow = makeFur(new THREE.CapsuleGeometry(0.03, 0.25, 8, 14).rotateZ(Math.PI / 2), { ...BROWS, shells: 12, length: 0.07, density: 56, droop: 0.05 })
            brow.position.set(EX * 1.04 * side, 0.53, frontZ(EX, 0.53) + 0.15)
            brow.rotation.y = 0.3 * side
            const lines = { 1: eyeLine(1, R), '-1': eyeLine(-1, R) }
            group.add(lines[1], lines[-1])
            this.head.add(group, brow)
            return { side, ball, lids, upper, lower, brow, lines }
        })

        this.feet = [-1, 1].map((side) => {
            const pivot = new THREE.Group()
            pivot.position.set(0.34 * side, -0.86, 0.22)
            const foot = makeFur(new THREE.SphereGeometry(0.17, 24, 18).scale(1, 0.8, 1.25), { ...FEET, shells: 14, length: 0.08, density: 50 })
            foot.position.y = -0.14
            pivot.add(foot)
            this.root.add(pivot)
            return { side, pivot }
        })

        const dark = new THREE.MeshBasicMaterial({ color: '#021a15' })
        this.mouthY = mouthY
        this.mouthLine = new THREE.Mesh(new THREE.BufferGeometry(), dark)
        this.mouthOpen = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), dark)
        // a half circle for the big open smile
        this.grin = new THREE.Mesh(new THREE.CircleGeometry(1, 40, Math.PI, Math.PI), dark)
        this.tongue = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: '#f0705c' }))
        this.head.add(this.mouthLine, this.mouthOpen, this.grin, this.tongue)
    }

    drawMouth(smile) {
        if (this.mouthSmile !== null && Math.abs(this.mouthSmile - smile) < 0.004) return
        this.mouthSmile = smile

        const wide = 0.15 + 0.07 * Math.abs(smile)
        const points = []
        for (let i = 0; i <= 8; i++) {
            const t = i / 4 - 1
            const x = t * wide
            const y = this.mouthY + smile * 0.13 * (t * t - 0.45)
            points.push(new THREE.Vector3(x, y, frontZ(x, y) + 0.055))
        }
        this.mouthLine.geometry.dispose()
        this.mouthLine.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 28, 0.022, 8)
    }

    setMood(name) {
        if (!moods[name]) return
        this.mood = name
        if (name === 'happy') this.hopStart = performance.now() / 1000
    }

    // moves the mouth for about as long as the line takes to say
    speak(text) {
        this.talkUntil = performance.now() / 1000 + Math.min(4, 0.4 + text.length * 0.045)
    }

    // x and y go from -1 to 1
    lookAt(x, y) {
        this.cursor = [clamp(x, -1, 1), clamp(y, -1, 1)]
    }

    // a click gives it a little shake
    poke() {
        this.pushSpeed.set((Math.random() < 0.5 ? -1 : 1) * 9, 5, 0)
        this.blink = 1
        if (this.mood !== 'asleep') this.hopStart = performance.now() / 1000
    }

    // the fur bends the way your hand moves
    stroke(dx, dy) {
        this.pushSpeed.x = clamp(this.pushSpeed.x + dx * 0.32, -14, 14)
        this.pushSpeed.y = clamp(this.pushSpeed.y - dy * 0.32, -14, 14)
    }

    hold(state) {
        this.held = state
    }

    spin() {
        this.spinStart = performance.now() / 1000
        this.hopStart = this.spinStart
    }

    resize() {
        const size = this.canvas.clientWidth || 240
        this.renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1))
        this.renderer.setSize(size, size, false)
    }

    isBusy(t) {
        return t < this.talkUntil || t - this.hopStart < 1.6 || this.push.length() > 0.04 || this.held || Math.abs(this.squash) > 0.01
    }

    frame(ms) {
        requestAnimationFrame(this.frame)
        const t = ms / 1000
        // 30 frames a second is enough when nothing much is happening, and is kinder to the battery
        if (ms - this.last < (this.isBusy(t) ? 15 : 31)) return
        const dt = clamp((ms - this.last) / 1000, 0.001, 0.05)
        this.last = ms
        this.update(t, dt)
        this.renderer.render(this.scene, this.camera)
    }

    update(t, dt) {
        const mood = moods[this.mood]
        const now = this.now
        const ease = this.still ? 1 : 1 - Math.exp(-dt * 9)
        const go = (key, target, speed = ease) => { now[key] += (target - now[key]) * speed }

        for (const key of ['upper', 'lower', 'slant', 'browY', 'browTilt', 'smile', 'roll', 'pupil']) {
            go(key, mood[key])
        }
        const [lookX, lookY] = mood.look || this.cursor
        const quick = this.still ? 1 : 1 - Math.exp(-dt * 14)
        go('lookX', lookX, quick)
        go('lookY', lookY, quick)

        // a springy push, so the fur swings back after a poke
        this.pushSpeed.addScaledVector(this.push, -90 * dt)
        this.pushSpeed.multiplyScalar(Math.exp(-7 * dt))
        this.push.addScaledVector(this.pushSpeed, dt)
        if (this.still) this.push.set(0, 0, 0)

        wind.uTime.value = this.still ? 0 : t
        wind.uPush.value.copy(this.push)

        // blinking
        if (!this.still && t > this.nextBlink) {
            this.blink = 1
            this.nextBlink = t + 2 + Math.random() * 3.5
        }
        this.blink = Math.max(0, this.blink - dt * 6)
        const shut = Math.sin(Math.min(1, this.blink) * Math.PI)

        // floating, breathing and hopping
        const sleepy = this.mood === 'asleep'
        const hopT = t - this.hopStart
        const hop = !this.still && hopT < 1.4 ? Math.abs(Math.sin(hopT * 6.7)) * 0.3 * (1 - hopT / 1.4) : 0
        const bob = this.still ? 0 : Math.sin(t * (sleepy ? 1.1 : 1.7)) * 0.04
        const breath = this.still ? 0 : Math.sin(t * (sleepy ? 1.1 : 1.7) + 1) * (sleepy ? 0.022 : 0.012)
        this.root.position.y = bob + hop - 0.12
        this.root.scale.set(1 - breath * 0.5 - hop * 0.12, 1 + breath + hop * 0.2, 1 - breath * 0.5)
        this.root.rotation.z = -this.push.x * 0.16

        // press to squash; it springs back when you let go
        const goal = this.held ? 0.3 : 0
        this.squashSpeed += (goal - this.squash) * 260 * dt
        this.squashSpeed *= Math.exp(-(this.held ? 16 : 7) * dt)
        this.squash = this.still ? goal : clamp(this.squash + this.squashSpeed * dt, -0.2, 0.4)
        this.root.scale.x *= 1 + this.squash * 0.45
        this.root.scale.y *= 1 - this.squash
        this.root.position.y -= this.squash * 0.95

        const turn = clamp((t - this.spinStart) / 0.9, 0, 1)
        this.root.rotation.y = this.still ? 0 : (1 - (1 - turn) ** 3) * Math.PI * 2

        this.head.rotation.set(now.lookY * 0.2 + (sleepy ? 0.12 : 0), now.lookX * 0.34, now.roll)

        const closed = now.upper - now.lower < 16
        for (const { side, ball, lids, upper, lower, brow, lines } of this.eyes) {
            lines[1].visible = closed && mood.eyeLine === 1
            lines[-1].visible = closed && mood.eyeLine === -1
            ball.material.uniforms.uLook.value.set(now.lookX * 0.5, -now.lookY * 0.42, 1).normalize()
            ball.material.uniforms.uPupil.value = now.pupil
            const up = now.upper + (-14 - now.upper) * shut * (now.upper > 0 ? 1 : 0)
            const low = now.lower + (-16 - now.lower) * shut * (now.lower < -20 ? 1 : 0)
            upper.rotation.x = rad(-up)
            lower.rotation.x = rad(-low)
            lids.rotation.z = rad(-now.slant * side)
            brow.position.y = 0.53 + now.browY - shut * 0.015
            brow.rotation.z = rad(-now.browTilt * side)
        }

        for (const { side, pivot } of this.feet) {
            pivot.rotation.z = this.push.x * 0.6 + side * 0.06
            pivot.rotation.x = (this.still ? 0 : Math.sin(t * 1.7 + side) * 0.12) - this.push.y * 0.4
        }

        // mouth
        const grinning = this.mood === 'happy'
        const talking = !this.still && t < this.talkUntil
        const flap = Math.abs(Math.sin(t * 13) * Math.sin(t * 7.3 + 1))
        const open = grinning ? (talking ? 0.65 + 0.35 * flap : 0.9) : talking ? 0.3 + 0.7 * flap : 0
        this.open += (open - this.open) * (this.still ? 1 : 1 - Math.exp(-dt * 22))
        const o = this.open
        const z = frontZ(0, this.mouthY)
        this.grin.visible = grinning && o > 0.06
        this.grin.position.set(0, this.mouthY + 0.05, z + 0.075)
        this.grin.scale.set(0.2, 0.2 * o + 0.001, 1)
        this.mouthOpen.visible = !grinning && o > 0.06
        this.mouthOpen.position.set(0, this.mouthY - 0.02, z + 0.03)
        this.mouthOpen.scale.set(0.095, 0.085 * o + 0.012, 0.05)
        this.tongue.visible = this.grin.visible
        this.tongue.position.set(0, this.mouthY + 0.05 - 0.145 * o, z + 0.075)
        this.tongue.scale.set(0.09, 0.05 * o + 0.004, 0.012)
        this.mouthLine.visible = !this.grin.visible
        this.drawMouth(now.smile)

        this.body.material.uniforms.uBlush.value = clamp((now.smile - 0.55) * 2, 0, 1)
    }
}
