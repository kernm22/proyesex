// TM + Arduino (Local) - app.js (MODIFICADO)
// Requiere abrir con Live Server y tener ./tm_model/{model.json,metadata.json,weights.bin}

const MODEL_URL    = "./tm_model/model.json";
const METADATA_URL = "./tm_model/metadata.json";

let model, webcam, maxPredictions, labelContainer;
let port, writer, lastClass = -1;
let running = false; // evita múltiples inits

async function connectSerial() {
  try {
    port = await navigator.serial.requestPort();
    await port.open({ baudRate: 9600 }); // 👈 igual que en Arduino
    writer = port.writable.getWriter();
    alert("Arduino conectado correctamente.");
  } catch (e) {
    console.error("Error al conectar el puerto serial:", e);
    alert("No se pudo abrir el puerto serial.");
  }
}

async function init() {
  if (running) return;
  running = true;

  try {
    const [r1, r2] = await Promise.all([fetch(MODEL_URL), fetch(METADATA_URL)]);
    if (!r1.ok || !r2.ok) throw new Error("Faltan archivos del modelo.");

    model = await tmImage.load(MODEL_URL, METADATA_URL);
    maxPredictions = model.getTotalClasses();

    webcam = new tmImage.Webcam(320, 240, true);
    await webcam.setup();
    await webcam.play();
    const wc = document.getElementById("webcam-container");
    wc.innerHTML = "";
    wc.appendChild(webcam.canvas);

    labelContainer = document.getElementById("label-container");
    labelContainer.innerHTML = "";
    for (let i = 0; i < maxPredictions; i++) {
      labelContainer.appendChild(document.createElement("div"));
    }

    window.requestAnimationFrame(loop);
  } catch (e) {
    console.error("Error cargando el modelo:", e);
    alert("Error cargando el modelo Teachable Machine.");
    running = false;
  }
}

async function loop() {
  webcam.update();
  await predict();
  window.requestAnimationFrame(loop);
}

async function predict() {
  const pred = await model.predict(webcam.canvas);

  let bestIdx = 0;
  let bestProb = 0;
  for (let i = 0; i < pred.length; i++) {
    const p = pred[i];
    labelContainer.childNodes[i].innerHTML = `${p.className}: ${p.probability.toFixed(2)}`;
    if (p.probability > bestProb) {
      bestProb = p.probability;
      bestIdx = i;
    }
  }

  // 👇 Mapeo de clases según nombres del modelo
  // Ajustá los nombres EXACTOS que tu modelo devuelve (p.ej. "Tornillo", "Tuerca", "Nulo")
  const className = pred[bestIdx].className.toLowerCase();
  let classValue = 3; // por defecto: nulo

  if (className.includes("tornillo")) classValue = 1;
  else if (className.includes("tuerca")) classValue = 2;
  else classValue = 3;

  // Solo envía si la probabilidad es buena y la clase cambió
  if (bestProb > 0.80 && classValue !== lastClass) {
    lastClass = classValue;

    if (writer) {
      const enc = new TextEncoder();
      await writer.write(enc.encode(`${classValue}\n`)); // 👈 solo envía "1", "2" o "3"
      console.log("Enviado al Arduino:", classValue);
    }
  }
}

document.getElementById("btnStart").onclick = init;
document.getElementById("btnConnect").onclick = connectSerial;

