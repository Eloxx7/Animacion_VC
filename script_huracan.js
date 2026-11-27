
/*
 * Huracán de bloques · Three.js + Tween.js
 *
 * Coreografía de bloques que se elevan desde una cuadrícula,
 * forman un huracán (embudo en espiral con ojo central)
 * y vuelven a caer.
 *
 * Controles:
 * R       = Grabar / parar vídeo (.webm)
 * ESPACIO = Pausar / reanudar cámara automática
 */

import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import "./style.css";

// ----------------------------------------------------------------
// PARÁMETROS
// ----------------------------------------------------------------

const N = 180;
const ESPACIADO = 1.6;

const T_SUBIDA = 2800;
const T_ESTRUCTURA = 14;
const T_HURACAN = 8000;
const T_CAIDA = 1800;
const T_REPOSO = 2500;

// ----------------------------------------------------------------
// VARIABLES GLOBALES
// ----------------------------------------------------------------

let scene, camera, renderer, controls;

const clock = new THREE.Clock();

let hemi, sol, destello;

const bloques = [];

let spin = 0;
let tormenta = 0;
let nivelRayo = 0;

let rayoActivo = false;
let rayoInicio = 0;

const COLOR_CIELO = new THREE.Color(0x9ec7e8);
const COLOR_TORMENTA = new THREE.Color(0x2b3340);

let recorder = null;
let trozos = [];

// ----------------------------------------------------------------
// INICIO
// ----------------------------------------------------------------

init();
animationLoop();

// ----------------------------------------------------------------
// INICIALIZACIÓN
// ----------------------------------------------------------------

function init() {

  // Escena
  scene = new THREE.Scene();

  scene.background = COLOR_CIELO.clone();

  scene.fog = new THREE.Fog(
    COLOR_CIELO.clone(),
    30,
    90
  );

  // Cámara
  camera = new THREE.PerspectiveCamera(
    60,
    window.innerWidth / window.innerHeight,
    0.1,
    200
  );

  camera.position.set(20, 11, 24);

  // Renderizador
  renderer = new THREE.WebGLRenderer({
    antialias: true
  });

  renderer.setPixelRatio(
    Math.min(window.devicePixelRatio, 2)
  );

  renderer.setSize(
    window.innerWidth,
    window.innerHeight
  );

  renderer.shadowMap.enabled = true;

  document.body.appendChild(renderer.domElement);

  // Controles de cámara
  controls = new OrbitControls(
    camera,
    renderer.domElement
  );

  controls.target.set(0, 6, 0);

  controls.enableDamping = true;

  controls.autoRotate = true;

  controls.autoRotateSpeed = 0.7;

  controls.maxPolarAngle = Math.PI / 2 - 0.05;

  // --------------------------------------------------------------
  // ILUMINACIÓN
  // --------------------------------------------------------------

  hemi = new THREE.HemisphereLight(
    0xffffff,
    0x556644,
    1.0
  );

  scene.add(hemi);

  sol = new THREE.DirectionalLight(
    0xffffff,
    1.4
  );

  sol.position.set(15, 30, 10);

  sol.castShadow = true;

  sol.shadow.mapSize.set(2048, 2048);

  Object.assign(sol.shadow.camera, {
    left: -25,
    right: 25,
    top: 25,
    bottom: -25,
    far: 80
  });

  scene.add(sol);

  // Luz de los relámpagos
  destello = new THREE.PointLight(
    0xaabbff,
    0,
    100,
    2
  );

  scene.add(destello);

  // --------------------------------------------------------------
  // SUELO
  // --------------------------------------------------------------

  const suelo = new THREE.Mesh(
    new THREE.CircleGeometry(60, 64),
    new THREE.MeshStandardMaterial({
      color: 0x5a6b4a,
      roughness: 1
    })
  );

  suelo.rotation.x = -Math.PI / 2;

  suelo.receiveShadow = true;

  scene.add(suelo);

  // Crear bloques
  crearBloques();

  // Eventos
  window.addEventListener("resize", onResize);

  window.addEventListener("keydown", onKey);
}

// ----------------------------------------------------------------
// CREACIÓN DE BLOQUES
// ----------------------------------------------------------------

function crearBloques() {

  const cols = Math.ceil(Math.sqrt(N));

  const filas = Math.ceil(N / cols);

  for (let i = 0; i < N; i++) {

    // Altura relativa
    const h = (i * 0.61803398875) % 1;

    // Ángulo áureo
    const ang = i * 2.399963;

    // Tamaño aleatorio
    const tam = new THREE.Vector3(
      0.7 + Math.random() * 0.6,
      0.4 + Math.random() * 0.5,
      0.7 + Math.random() * 0.6
    );

    // Color según altura
    const color = new THREE.Color().setHSL(
      0.6 - 0.12 * h,
      0.55,
      0.32 + 0.38 * h
    );

    // Geometría
    const geometria = new THREE.BoxGeometry(
      tam.x,
      tam.y,
      tam.z
    );

    // Material
    const material = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.6,
      metalness: 0.1
    });

    const malla = new THREE.Mesh(
      geometria,
      material
    );

    malla.castShadow = true;

    malla.receiveShadow = true;

    scene.add(malla);

    // Datos del bloque
    const b = {

      malla,

      h,

      ang,

      tam,

      gx:
        ((i % cols) - (cols - 1) / 2) *
        ESPACIADO,

      gz:
        (Math.floor(i / cols) - (filas - 1) / 2) *
        ESPACIADO,

      spinK: 0.8 + Math.random() * 0.5,

      volteo: new THREE.Vector3(
        Math.random() * 2 - 1,
        0,
        Math.random() * 2 - 1
      ),

      estado: {
        u: 0
      }

    };

    bloques.push(b);

    coreografia(b, i);

    posicionar(b);
  }
}

// ----------------------------------------------------------------
// COREOGRAFÍA DE CADA BLOQUE
// ----------------------------------------------------------------

function coreografia(b, i) {
  b.tInicio = performance.now() + i * T_ESTRUCTURA;
}

function actualizarCiclo(b, tiempo) {

  const duracionCiclo =
    T_SUBIDA +
    T_HURACAN +
    T_CAIDA +
    T_REPOSO;

  let transcurrido =
    ((tiempo - b.tInicio) % duracionCiclo +
      duracionCiclo) %
    duracionCiclo;

  if (transcurrido < T_SUBIDA) {
    const x = transcurrido / T_SUBIDA;
    b.estado.u = x * x * (3 - 2 * x);
  } else if (
    transcurrido <
    T_SUBIDA + T_HURACAN
  ) {
    b.estado.u = 1;
  } else if (
    transcurrido <
    T_SUBIDA + T_HURACAN + T_CAIDA
  ) {
    const x =
      (transcurrido - T_SUBIDA - T_HURACAN) /
      T_CAIDA;
    b.estado.u = 1 - x;
  } else {
    b.estado.u = 0;
  }
}

// ----------------------------------------------------------------
// POSICIONAMIENTO DE LOS BLOQUES
// ----------------------------------------------------------------

function posicionar(b) {

  const u = b.estado.u;

  const h = b.h;

  // Radio del embudo
  const radio =
    1.5 +
    Math.pow(h, 1.4) * 8 +
    Math.sin(spin * 0.7 + b.ang) * 0.4;

  // Giro de los bloques
  const ang =
    b.ang +
    spin * (1.6 - h) * b.spinK;

  const vx = Math.cos(ang) * radio;

  const vz = Math.sin(ang) * radio;

  const vy = 0.8 + h * 13;

  // Salto durante la transición
  const arco = Math.sin(Math.PI * u) * 3;

  // Interpolación de posiciones
  b.malla.position.set(

    THREE.MathUtils.lerp(
      b.gx,
      vx,
      u
    ),

    THREE.MathUtils.lerp(
      b.tam.y / 2,
      vy,
      u
    ) + arco,

    THREE.MathUtils.lerp(
      b.gz,
      vz,
      u
    )

  );

  // Rotación
  b.malla.rotation.set(

    b.volteo.x * spin * u,

    -ang * u,

    b.volteo.z * spin * u

  );
}

// ----------------------------------------------------------------
// RELÁMPAGOS
// ----------------------------------------------------------------

function lanzarRayo() {

  if (rayoActivo) return;

  rayoActivo = true;
  rayoInicio = performance.now();

  destello.position.set(

    (Math.random() - 0.5) * 12,

    12 + Math.random() * 5,

    (Math.random() - 0.5) * 12

  );

}

// ----------------------------------------------------------------
// GRABACIÓN DE VÍDEO
// ----------------------------------------------------------------

function alternarGrabacion() {

  const hud = document.getElementById("rec");

  // Detener grabación
  if (
    recorder &&
    recorder.state === "recording"
  ) {

    recorder.stop();

    return;
  }

  // Comprobar soporte
  if (!window.MediaRecorder) {

    alert("Tu navegador no soporta la grabación de vídeo.");

    return;
  }

  const tipo = [
    "video/webm;codecs=vp9",
    "video/webm"
  ].find((t) => MediaRecorder.isTypeSupported(t));

  const opciones = {
    videoBitsPerSecond: 12_000_000
  };

  if (tipo) {
    opciones.mimeType = tipo;
  }

  recorder = new MediaRecorder(
    renderer.domElement.captureStream(60),
    opciones
  );

  trozos = [];

  recorder.ondataavailable = (e) => {

    if (e.data.size) {

      trozos.push(e.data);

    }

  };

  recorder.onstop = () => {

    const url = URL.createObjectURL(
      new Blob(trozos, {
        type: recorder.mimeType || "video/webm"
      })
    );

    const a = document.createElement("a");

    a.href = url;

    a.download = "huracan_bloques.webm";

    a.click();

    URL.revokeObjectURL(url);

    if (hud) {
      hud.style.display = "none";
    }

  };

  recorder.start();

  if (hud) {
    hud.style.display = "block";
  }
}

// ----------------------------------------------------------------
// EVENTOS DEL TECLADO
// ----------------------------------------------------------------

function onKey(e) {

  if (
    e.key === "r" ||
    e.key === "R"
  ) {

    alternarGrabacion();

  }

  if (e.code === "Space") {

    e.preventDefault();

    controls.autoRotate = !controls.autoRotate;

  }

}

// ----------------------------------------------------------------
// REDIMENSIONAR VENTANA
// ----------------------------------------------------------------

function onResize() {

  camera.aspect =
    window.innerWidth / window.innerHeight;

  camera.updateProjectionMatrix();

  renderer.setSize(
    window.innerWidth,
    window.innerHeight
  );

}

// ----------------------------------------------------------------
// BUCLE PRINCIPAL DE ANIMACIÓN
// ----------------------------------------------------------------


function animationLoop() {

  requestAnimationFrame(animationLoop);

  const dt = Math.min(clock.getDelta(), 0.05);
  const tiempo = performance.now();

  bloques.forEach((b) => actualizarCiclo(b, tiempo));

  if (rayoActivo) {
    const progreso =
      (tiempo - rayoInicio) / 380;

    if (progreso >= 1) {
      nivelRayo = 0;
      rayoActivo = false;
    } else {
      nivelRayo = 1 - progreso * progreso;
    }
  }

  // Calcular intensidad de la tormenta
  tormenta =
    bloques.reduce(
      (s, b) => s + b.estado.u,
      0
    ) / bloques.length;

  // Velocidad del remolino
  spin += dt * (0.4 + 2.2 * tormenta);

  // Actualizar posición de los bloques
  bloques.forEach(posicionar);

  // Cambiar el ambiente
  scene.background.lerpColors(
    COLOR_CIELO,
    COLOR_TORMENTA,
    tormenta
  );

  scene.fog.color.copy(scene.background);

  sol.intensity = 1.4 - 0.9 * tormenta;

  hemi.intensity =
    1.0 - 0.55 * tormenta + nivelRayo * 1.5;

  destello.intensity = nivelRayo * 3000;

  // Generar relámpagos
  if (tormenta > 0.6 && Math.random() < 0.005) {
    lanzarRayo();
  }

  controls.update();

  renderer.render(scene, camera);
}

