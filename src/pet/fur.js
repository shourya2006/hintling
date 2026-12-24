import * as THREE from 'three'

// Fur is drawn as many thin copies ("shells") of a shape, each a little bigger than the last.
// Every shell keeps only small dots, and the dots line up from shell to shell to form hairs.

// Shared by every furry part, so all the hair moves together
export const wind = {
    uTime: { value: 0 },
    uSway: { value: 1 },
    uPush: { value: new THREE.Vector3() }
}

const vertexShader = `
uniform float uShells, uLength, uTime, uSway, uDroop;
uniform vec3 uPush;
uniform vec4 uBare[3];
varying vec3 vRoot, vRootNormal, vNormalView, vToEye;
varying float vHeight;

void main() {
    float h = float(gl_InstanceID) / (uShells - 1.0);
    vec3 n = normalize(normal);

    // which way the hair leans: down, plus a slow swirl, plus how the pet is moving
    vec3 lean = vec3(0.0, -uDroop, 0.0);
    lean += 0.22 * sin(position.yzx * vec3(3.1, 4.3, 3.7) + uTime * vec3(1.1, 0.8, 1.3) * uSway);
    lean += uPush;

    // short fur around the eyes and mouth, combed away from them
    float len = uLength;
    for (int i = 0; i < 3; i++) {
        if (uBare[i].w <= 0.0) continue;
        vec3 away = position - uBare[i].xyz;
        float d = length(away);
        float near = 1.0 - smoothstep(uBare[i].w * 0.85, uBare[i].w * 1.75, d);
        len = min(len, uLength * mix(1.0, 0.16, near));
        lean += normalize(away + 0.0001) * near * 0.8;
    }

    lean -= n * dot(lean, n) * 0.6;
    vec3 p = position + normalize(n + lean * h * 1.15) * len * h;

    vec4 view = modelViewMatrix * vec4(p, 1.0);
    vRoot = position;
    vRootNormal = n;
    vNormalView = normalize(normalMatrix * normalize(n + lean * h * 0.35));
    vToEye = normalize(-view.xyz);
    vHeight = h;
    gl_Position = projectionMatrix * view;
}`

const fragmentShader = `
uniform float uDensity, uThick, uBlush, uShade;
uniform vec3 uRootColor, uTipColor, uStreakColor, uBlushColor;
varying vec3 vRoot, vRootNormal, vNormalView, vToEye;
varying float vHeight;

vec3 random3(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.xxy + p.yxx) * p.zyx);
}

void main() {
    // each small cell on the skin grows one hair at a random spot
    vec3 cell = floor(vRoot * uDensity);
    vec3 rnd = random3(cell + 71.0);
    vec3 offset = vRoot * uDensity - (cell + 0.25 + 0.5 * rnd);
    vec3 n = normalize(vRootNormal);
    offset -= n * dot(offset, n);

    float hairHeight = 0.5 + 0.5 * rnd.x;
    float k = vHeight / hairHeight;
    if (vHeight > 0.0 && (k > 1.0 || length(offset) > uThick * (1.0 - k * k * 0.8))) discard;

    vec3 color = mix(uRootColor, uTipColor, pow(vHeight, 0.8));
    color = mix(color, uStreakColor, step(0.82, rnd.y) * vHeight * 0.55);
    color *= 0.86 + 0.28 * rnd.z;

    // a soft blush on the cheeks when happy
    vec3 cheek = vec3(abs(vRoot.x) - 0.56, vRoot.y + 0.16, vRoot.z - 0.72);
    color = mix(color, uBlushColor, uBlush * smoothstep(0.26, 0.04, length(cheek)) * vHeight * 0.75);

    vec3 normalDir = normalize(vNormalView);
    float light = dot(normalDir, normalize(vec3(-0.45, 0.75, 0.6))) * 0.5 + 0.5;
    float rim = pow(1.0 - max(dot(normalDir, normalize(vToEye)), 0.0), 2.5);
    float depth = mix(uShade, 1.0, vHeight);

    color *= (0.42 + 1.05 * light * light) * depth;
    color += uTipColor * rim * 0.35 * vHeight * light;

    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
}`

export const makeFur = (geometry, options) => {
    const { shells = 32, length = 0.2, density = 34, thick = 0.46, droop = 0.35, shade = 0.3, root, tip, streak, bare = [] } = options

    const uBare = [0, 1, 2].map((i) => bare[i] || new THREE.Vector4(0, 0, 0, 0))

    const material = new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        side: THREE.DoubleSide,
        uniforms: {
            ...wind,
            uShells: { value: shells },
            uLength: { value: length },
            uDensity: { value: density },
            uThick: { value: thick },
            uDroop: { value: droop },
            uBlush: { value: 0 },
            uShade: { value: shade },
            uBare: { value: uBare },
            uRootColor: { value: new THREE.Color(root) },
            uTipColor: { value: new THREE.Color(tip) },
            uStreakColor: { value: new THREE.Color(streak || tip) },
            uBlushColor: { value: new THREE.Color('#ff7d63') }
        }
    })

    const mesh = new THREE.InstancedMesh(geometry, material, shells)
    const still = new THREE.Matrix4()
    for (let i = 0; i < shells; i++) {
        mesh.setMatrixAt(i, still)
    }
    mesh.frustumCulled = false
    return mesh
}
