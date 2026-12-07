import { FFmpeg } from "https://esm.sh/@ffmpeg/ffmpeg@0.12.10";
import { fetchFile, toBlobURL } from "https://esm.sh/@ffmpeg/util@0.12.2";

const $ = (id) => document.getElementById(id);
const input = $("videoInput"), drop = $("dropzone"), processBtn = $("processBtn");
const fps = $("fps"), scale = $("scale"), modeNotice = $("modeNotice");
const logBox = $("log"), downloadBtn = $("downloadBtn");
let selectedFile = null, ffmpeg = null, loaded = false, outputUrl = null;

function log(message, type="SYS") {
  const p = document.createElement("p");
  const t = document.createElement("time"); t.textContent = type;
  p.append(t, document.createTextNode(message)); logBox.append(p); logBox.scrollTop = logBox.scrollHeight;
}
function setProgress(value, title, message) {
  $("progressFill").style.width = `${value}%`;
  $("progressPercent").textContent = `${Math.round(value)}%`;
  $("progressTitle").textContent = title;
  $("progressText").textContent = message;
}
function currentMode(){ return document.querySelector('input[name="mode"]:checked').value; }
function syncMode(){
  const convert = currentMode() === "convert";
  fps.disabled = !convert; scale.disabled = !convert;
  modeNotice.textContent = convert
    ? "FPS dan skala akan diproses ulang. Proses ini mengubah data video dan dapat membutuhkan waktu serta memori besar."
    : "Stream video/audio disalin tanpa encode ulang. FPS dan resolusi asli tetap; perubahan metadata bergantung pada format.";
  document.querySelectorAll(".mode").forEach(el => el.classList.toggle("selected", el.querySelector("input").checked));
}
document.querySelectorAll('input[name="mode"]').forEach(el => el.addEventListener("change", syncMode));
syncMode();

function setFile(file){
  if(!file) return;
  if(!file.type.startsWith("video/") && !/\.(mp4|mov|mkv|webm|avi)$/i.test(file.name)){
    log("File tidak dikenali sebagai video.", "WARN"); return;
  }
  selectedFile = file;
  $("fileInfo").textContent = `${file.name} · ${(file.size/1024/1024).toFixed(1)} MB`;
  processBtn.disabled = false; downloadBtn.hidden = true;
  log(`File dipilih: ${file.name} (${(file.size/1024/1024).toFixed(1)} MB)`);
  setProgress(0,"READY TO PROCESS","Video siap diproses.");
}
input.addEventListener("change", e => setFile(e.target.files[0]));
["dragenter","dragover"].forEach(evt => drop.addEventListener(evt,e=>{e.preventDefault();drop.classList.add("drag")}));
["dragleave","drop"].forEach(evt => drop.addEventListener(evt,e=>{e.preventDefault();drop.classList.remove("drag")}));
drop.addEventListener("drop",e=>setFile(e.dataTransfer.files[0]));

async function loadEngine(){
  if(loaded) return;
  setProgress(3,"LOADING ENGINE","Memuat mesin pemrosesan FFmpeg...");
  log("Memuat FFmpeg.wasm dari CDN. Unduhan awal dapat cukup besar.");
  ffmpeg = new FFmpeg();
  ffmpeg.on("log", ({message}) => { if(message) log(message.slice(0,180),"FFMPEG"); });
  ffmpeg.on("progress", ({progress}) => {
    if(Number.isFinite(progress)) setProgress(Math.max(5,Math.min(96,progress*100)),"PROCESSING", "Sedang memproses video...");
  });
  const coreBase =
    "https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/umd";

    const classWorkerURL = await toBlobURL(
      "https://esm.sh/@ffmpeg/ffmpeg@0.12.10/es2022/worker.js",
        "text/javascript"
        );

        await ffmpeg.load({
          classWorkerURL,
            coreURL: await toBlobURL(
                `${coreBase}/ffmpeg-core.js`,
                    "text/javascript"
                      ),
                        wasmURL: await toBlobURL(
                            `${coreBase}/ffmpeg-core.wasm`,
                                "application/wasm"
                                  )
                                  });
  loaded = true; log("Mesin FFmpeg siap.");
}

processBtn.addEventListener("click", async () => {
  if(!selectedFile) return;
  processBtn.disabled = true; downloadBtn.hidden = true;
  if(outputUrl) URL.revokeObjectURL(outputUrl);
  const safeName = ($("outputName").value.trim().replace(/[^a-z0-9_-]/gi,"_") || "patched_video");
  const ext = selectedFile.name.split(".").pop().toLowerCase();
  const inputName = `input.${ext}`;
  const outputName = `${safeName}.mp4`;
  try {
    await loadEngine();
    setProgress(8,"PREPARING","Menyiapkan file video...");
    await ffmpeg.writeFile(inputName, await fetchFile(selectedFile));
    const args = ["-i", inputName, "-map", "0", "-map_metadata", "0"];
    if(currentMode() === "copy"){
      args.push("-c", "copy", "-movflags", "+faststart", outputName);
      log("Mode Zero Re-encoding: menyalin stream tanpa encode ulang.");
    } else {
      const targetFps = fps.value, factor = Number(scale.value);
      args.push("-vf", `fps=${targetFps},scale=trunc(iw*${factor}/2)*2:trunc(ih*${factor}/2)*2`,
        "-r", targetFps, "-c:v", "libx264", "-preset", "ultrafast", "-crf", "18",
        "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", outputName);
      log(`Mode Processing: target ${targetFps} FPS, scale ${factor}x. Video akan di-encode ulang.`);
    }
    setProgress(10,"PROCESSING","Menjalankan pemrosesan...");
    const code = await ffmpeg.exec(args);
    if(code !== 0) throw new Error(`FFmpeg berhenti dengan kode ${code}.`);
    const data = await ffmpeg.readFile(outputName);
    const blob = new Blob([data.buffer], {type:"video/mp4"});
    outputUrl = URL.createObjectURL(blob);
    downloadBtn.href = outputUrl; downloadBtn.download = outputName; downloadBtn.hidden = false;
    setProgress(100,"COMPLETED","Selesai. File siap diunduh.");
    log(`Berhasil membuat ${outputName} (${(blob.size/1024/1024).toFixed(1)} MB).`,"DONE");
  } catch(err) {
    console.error(err);
    setProgress(0,"PROCESS FAILED",err.message || "Terjadi kesalahan saat memproses.");
    log(err.message || String(err),"ERROR");
    log("Coba file yang lebih kecil atau gunakan browser/perangkat dengan memori lebih besar.","TIP");
  } finally {
    processBtn.disabled = !selectedFile;
  }
});
window.addEventListener("beforeunload",()=>{if(outputUrl)URL.revokeObjectURL(outputUrl)});
