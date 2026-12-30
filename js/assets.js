const $ = (s) => document.querySelector(s),
  all = (s) => Array.from(document.querySelectorAll(s)),
  clamp = (n, a, b) => Math.max(a, Math.min(n, b));
const base = "assets/esod/",
  pathFor = (n, key) => base + "images/scene_0" + n + "/" + key + ".webp";
const integration = { method: null, motivation: null };
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const explanations = [
    "ESOD extracts shallow features across the whole intersection.",
    "ObjSeeker highlights locations likely to contain objects.",
    "AdaSlicer selects feature patches. Their footprints are shown on the image.",
    "SparseHead predicts boxes and classes. Here, 40 of 44 annotations have a match at a score threshold of 0.25.",
  ],
  notes = {
    scene_02: "All eight objects are matched in a small fraction of the image.",
    scene_03:
      "Nearly every center is covered, yet many objects remain unmatched.",
    scene_04: "Twelve centers lie outside the patches in this night scene.",
    scene_05:
      "The pedestrian near the fence falls outside every selected patch.",
    scene_06:
      "All centers are covered, but the bicycle prediction scores only 0.225.",
    scene_07: "Selected patches contain 97 of the 106 annotated centers.",
    scene_08: "Only one annotated center falls outside the selected patches.",
    scene_09:
      "The patches cover about a quarter of the image and contain 48 labeled centers.",
  };
const sceneTitles = {
  scene_02: "Sparse Parking Lot",
  scene_03: "Crowded Crossing",
  scene_04: "Night Market",
  scene_05: "Outside the Patches",
  scene_06: "Below the Threshold",
  scene_07: "Aerial View",
  scene_08: "Sun Glare",
  scene_09: "Toll Plaza",
};
const sceneIds = Object.keys(sceneTitles);
const layerKeys = [
  "01_original",
  "06_patches",
  "02_ground_truth",
  "08_detection",
];
let dataPromise;
async function data() {
  if (dataPromise) return dataPromise;
  dataPromise = Promise.all(
    ["gallery", "experiment_summary"].map(async (name) => {
      if (location.protocol === "file:") return offlineData[name];
      const r = await fetch(base + "data/" + name + ".json");
      if (!r.ok) throw Error(name);
      return r.json();
    }),
  )
    .then(([rows, summary]) => {
      const main = summary.configs.find((c) => c.run === "S1536"),
        total = summary.groups.find((g) => g.group === "All");
      if (
        !Array.isArray(rows) ||
        total.n_images !== 548 ||
        total.gt !== 38759 ||
        [
          main.map,
          main.ap50,
          total.area,
          total.center,
          total.recall,
          main.recall25,
        ]
          .map((v) => (v * 100).toFixed(2))
          .join() !== "34.38,58.01,30.80,97.68,71.87,71.87"
      )
        throw Error("Check experiment data");
      return new Map(rows.map((s) => [s.scene_id, s]));
    })
    .catch((e) => {
      dataPromise = null;
      throw e;
    });
  return dataPromise;
}
async function decoded(src, alt, w, h) {
  const im = new Image();
  im.alt = alt;
  im.src = src;
  await im.decode();
  if (w && (im.naturalWidth !== w || im.naturalHeight !== h))
    throw Error("Size mismatch");
  return im;
}
function near(el, fn) {
  const io = new IntersectionObserver(
    (es) => {
      if (es.some((e) => e.isIntersecting)) {
        io.disconnect();
        fn();
      }
    },
    { rootMargin: "280px" },
  );
  io.observe(el);
}
function active(el, i) {
  Array.from(el.children).forEach((b, j) =>
    b.setAttribute("aria-pressed", i === j),
  );
}
function bind(el, fn) {
  Array.from(el.children).forEach((b, j) => (b.onclick = () => fn(j)));
}
function fade(el, ms) {
  if (!motion.matches && ms)
    return el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms });
}
function replaceLayer(el, next, ms) {
  const old = el.lastElementChild;
  el.replaceChildren(...(old ? [old] : []), next);
  const a = fade(next, ms);
  if (a) a.onfinish = () => old?.remove();
  else old?.remove();
}
function retry(el, fn) {
  const box = document.createElement("div"),
    button = document.createElement("button");
  box.setAttribute("role", "alert");
  button.textContent = "Retry";
  box.append("Could not load this image. ", button);
  el.after(box);
  button.onclick = () => {
    box.remove();
    fn();
  };
  return box;
}
function zoomControls(id, change, reset) {
  let [minus, output, plus, restore] = $(id).children;
  minus.onclick = () => change(-1);
  plus.onclick = () => change(1);
  restore.onclick = reset;
  return (z) => {
    output.textContent = z + "×";
    minus.disabled = z <= 1;
    plus.disabled = z >= 4;
  };
}

const offlineData = {
  gallery: [
    {
      scene_id: "scene_01",
      image_id: "0000335_03921_d_0000063",
      title: "Intersection",
      width: 1360,
      height: 765,
      statistics: {
        objects: 44,
        patch_count: 29,
        area_ratio: 0.4199942129629631,
        covered: 44,
        coverage: 1.0,
        tp: 40,
        fp: 6,
        fn: 4,
      },
      backup: false,
      assets: {
        "01_original": {
          url: "images/scene_01/01_original.webp",
          width: 1360,
          height: 765,
        },
        "04_heatmap_overlay": {
          url: "images/scene_01/04_heatmap_overlay.webp",
          width: 1360,
          height: 765,
        },
        "06_patches": {
          url: "images/scene_01/06_patches.webp",
          width: 1360,
          height: 765,
        },
        "08_detection": {
          url: "images/scene_01/08_detection.webp",
          width: 1360,
          height: 765,
        },
        "11_pipeline": {
          url: "images/scene_01/11_pipeline.webp",
          width: 1374,
          height: 878,
        },
        "13_resolution": {
          url: "images/scene_01/13_resolution.webp",
          width: 1572,
          height: 1037,
        },
      },
    },
    {
      scene_id: "scene_02",
      image_id: "0000026_00000_d_0000024",
      title: "Sparse parking lot",
      width: 1360,
      height: 765,
      statistics: {
        objects: 8,
        patch_count: 13,
        area_ratio: 0.1585165895061728,
        covered: 8,
        coverage: 1.0,
        tp: 8,
        fp: 0,
        fn: 0,
      },
      backup: false,
      assets: {
        "01_original": {
          url: "images/scene_02/01_original.webp",
          width: 1360,
          height: 765,
        },
        "02_ground_truth": {
          url: "images/scene_02/02_ground_truth.webp",
          width: 1360,
          height: 765,
        },
        "04_heatmap_overlay": {
          url: "images/scene_02/04_heatmap_overlay.webp",
          width: 1360,
          height: 765,
        },
        "06_patches": {
          url: "images/scene_02/06_patches.webp",
          width: 1360,
          height: 765,
        },
        "07_retained": {
          url: "images/scene_02/07_retained.webp",
          width: 1360,
          height: 765,
        },
        "08_detection": {
          url: "images/scene_02/08_detection.webp",
          width: 1360,
          height: 765,
        },
      },
    },
    {
      scene_id: "scene_03",
      image_id: "0000291_03801_d_0000887",
      title: "Crowded crossing",
      width: 1360,
      height: 765,
      statistics: {
        objects: 191,
        patch_count: 29,
        area_ratio: 0.37234760802469125,
        covered: 188,
        coverage: 0.9842931937172775,
        tp: 102,
        fp: 88,
        fn: 89,
      },
      backup: false,
      assets: {
        "01_original": {
          url: "images/scene_03/01_original.webp",
          width: 1360,
          height: 765,
        },
        "02_ground_truth": {
          url: "images/scene_03/02_ground_truth.webp",
          width: 1360,
          height: 765,
        },
        "04_heatmap_overlay": {
          url: "images/scene_03/04_heatmap_overlay.webp",
          width: 1360,
          height: 765,
        },
        "06_patches": {
          url: "images/scene_03/06_patches.webp",
          width: 1360,
          height: 765,
        },
        "08_detection": {
          url: "images/scene_03/08_detection.webp",
          width: 1360,
          height: 765,
        },
      },
    },
    {
      scene_id: "scene_04",
      image_id: "0000055_00000_d_0000109",
      title: "Night market",
      width: 960,
      height: 540,
      statistics: {
        objects: 101,
        patch_count: 32,
        area_ratio: 0.4435763888888887,
        covered: 89,
        coverage: 0.8811881188118812,
        tp: 53,
        fp: 18,
        fn: 48,
      },
      backup: false,
      assets: {
        "01_original": {
          url: "images/scene_04/01_original.webp",
          width: 960,
          height: 540,
        },
        "02_ground_truth": {
          url: "images/scene_04/02_ground_truth.webp",
          width: 960,
          height: 540,
        },
        "04_heatmap_overlay": {
          url: "images/scene_04/04_heatmap_overlay.webp",
          width: 960,
          height: 540,
        },
        "06_patches": {
          url: "images/scene_04/06_patches.webp",
          width: 960,
          height: 540,
        },
        "08_detection": {
          url: "images/scene_04/08_detection.webp",
          width: 960,
          height: 540,
        },
      },
    },
    {
      scene_id: "scene_05",
      image_id: "0000086_00592_d_0000002",
      title: "Outside the patches",
      width: 960,
      height: 540,
      statistics: {
        objects: 65,
        patch_count: 25,
        area_ratio: 0.3022280092592593,
        covered: 59,
        coverage: 0.9076923076923077,
        tp: 48,
        fp: 18,
        fn: 17,
      },
      backup: false,
      assets: {
        "01_original": {
          url: "images/scene_05/01_original.webp",
          width: 960,
          height: 540,
        },
        "02_ground_truth": {
          url: "images/scene_05/02_ground_truth.webp",
          width: 960,
          height: 540,
        },
        "04_heatmap_overlay": {
          url: "images/scene_05/04_heatmap_overlay.webp",
          width: 960,
          height: 540,
        },
        "06_patches": {
          url: "images/scene_05/06_patches.webp",
          width: 960,
          height: 540,
        },
        "08_detection": {
          url: "images/scene_05/08_detection.webp",
          width: 960,
          height: 540,
        },
        "10_zoom": {
          url: "images/scene_05/10_zoom.webp",
          width: 1114,
          height: 732,
        },
      },
    },
    {
      scene_id: "scene_06",
      image_id: "0000271_05001_d_0000397",
      title: "Below the threshold",
      width: 1360,
      height: 765,
      statistics: {
        objects: 90,
        patch_count: 24,
        area_ratio: 0.3371913580246915,
        covered: 90,
        coverage: 1.0,
        tp: 50,
        fp: 25,
        fn: 40,
      },
      backup: false,
      assets: {
        "01_original": {
          url: "images/scene_06/01_original.webp",
          width: 1360,
          height: 765,
        },
        "02_ground_truth": {
          url: "images/scene_06/02_ground_truth.webp",
          width: 1360,
          height: 765,
        },
        "04_heatmap_overlay": {
          url: "images/scene_06/04_heatmap_overlay.webp",
          width: 1360,
          height: 765,
        },
        "06_patches": {
          url: "images/scene_06/06_patches.webp",
          width: 1360,
          height: 765,
        },
        "08_detection": {
          url: "images/scene_06/08_detection.webp",
          width: 1360,
          height: 765,
        },
        "10_zoom": {
          url: "images/scene_06/10_zoom.webp",
          width: 1114,
          height: 732,
        },
      },
    },
    {
      scene_id: "scene_07",
      image_id: "0000253_00001_d_0000001",
      title: "Aerial view",
      width: 960,
      height: 540,
      statistics: {
        objects: 106,
        patch_count: 32,
        area_ratio: 0.3855613425925926,
        covered: 97,
        coverage: 0.9150943396226415,
        tp: 87,
        fp: 29,
        fn: 19,
      },
      backup: true,
      assets: {
        "01_original": {
          url: "images/scene_07/01_original.webp",
          width: 960,
          height: 540,
        },
        "02_ground_truth": {
          url: "images/scene_07/02_ground_truth.webp",
          width: 960,
          height: 540,
        },
        "04_heatmap_overlay": {
          url: "images/scene_07/04_heatmap_overlay.webp",
          width: 960,
          height: 540,
        },
        "06_patches": {
          url: "images/scene_07/06_patches.webp",
          width: 960,
          height: 540,
        },
        "08_detection": {
          url: "images/scene_07/08_detection.webp",
          width: 960,
          height: 540,
        },
      },
    },
    {
      scene_id: "scene_08",
      image_id: "0000289_06201_d_0000842",
      title: "Sun glare",
      width: 1360,
      height: 765,
      statistics: {
        objects: 79,
        patch_count: 26,
        area_ratio: 0.36945408950617276,
        covered: 78,
        coverage: 0.9873417721518988,
        tp: 69,
        fp: 19,
        fn: 10,
      },
      backup: true,
      assets: {
        "01_original": {
          url: "images/scene_08/01_original.webp",
          width: 1360,
          height: 765,
        },
        "02_ground_truth": {
          url: "images/scene_08/02_ground_truth.webp",
          width: 1360,
          height: 765,
        },
        "04_heatmap_overlay": {
          url: "images/scene_08/04_heatmap_overlay.webp",
          width: 1360,
          height: 765,
        },
        "06_patches": {
          url: "images/scene_08/06_patches.webp",
          width: 1360,
          height: 765,
        },
        "08_detection": {
          url: "images/scene_08/08_detection.webp",
          width: 1360,
          height: 765,
        },
      },
    },
    {
      scene_id: "scene_09",
      image_id: "0000276_04001_d_0000527",
      title: "Toll plaza",
      width: 1360,
      height: 765,
      statistics: {
        objects: 54,
        patch_count: 19,
        area_ratio: 0.25265239197530853,
        covered: 48,
        coverage: 0.8888888888888888,
        tp: 33,
        fp: 26,
        fn: 21,
      },
      backup: true,
      assets: {
        "01_original": {
          url: "images/scene_09/01_original.webp",
          width: 1360,
          height: 765,
        },
        "02_ground_truth": {
          url: "images/scene_09/02_ground_truth.webp",
          width: 1360,
          height: 765,
        },
        "04_heatmap_overlay": {
          url: "images/scene_09/04_heatmap_overlay.webp",
          width: 1360,
          height: 765,
        },
        "06_patches": {
          url: "images/scene_09/06_patches.webp",
          width: 1360,
          height: 765,
        },
        "08_detection": {
          url: "images/scene_09/08_detection.webp",
          width: 1360,
          height: 765,
        },
      },
    },
  ],
  experiment_summary: {
    configs: [
      {
        run: "S1024",
        batch: 4,
        precision: 0.5850575265038425,
        recall: 0.4943567284658949,
        ap50: 0.5005066679877256,
        map: 0.2912447898036996,
        bpr: 0.9712066650390624,
        occupancy: 0.421304851770401,
        ap75: 0.2952956786917948,
        area: 0.3143610525015206,
        center: 0.9759023710622048,
        recall25: 0.6307696276993731,
        n: 600,
        peak_mib: 278.38818359375,
        fps: 11.1311570902311,
        end_to_end_fps: 8.743707121405901,
        pre_mean: 24.53004615624745,
        pre_median: 23.53874945640564,
        pre_p95: 44.97119405269624,
        forward_mean: 74.48533320665359,
        forward_median: 71.51181411743164,
        forward_p95: 110.7424512386322,
        nms_mean: 15.352586777210236,
        nms_median: 12.306382894515991,
        nms_p95: 45.33248295783981,
        inference_mean: 89.83791998386383,
        inference_median: 84.72849202156067,
        inference_p95: 146.32791347503658,
        total_mean: 114.36796614011128,
        total_median: 109.02383089065552,
        total_p95: 180.02059307098386,
        spread: 0.1413166256992453,
      },
      {
        run: "S1536",
        batch: 4,
        precision: 0.6645408755943317,
        recall: 0.5532389125546077,
        ap50: 0.5800804728626434,
        map: 0.3438197933646676,
        bpr: 0.971155047416687,
        occupancy: 0.425452709197998,
        ap75: 0.3520185209968876,
        area: 0.3080028139643597,
        center: 0.9767795866766428,
        recall25: 0.7186975928171522,
        n: 600,
        peak_mib: 352.84130859375,
        fps: 8.89157681973165,
        end_to_end_fps: 7.625122993175213,
        pre_mean: 18.67943441549937,
        pre_median: 15.095362424850464,
        pre_p95: 43.616445636749255,
        forward_mean: 89.56415318806967,
        forward_median: 85.60681653022766,
        forward_p95: 133.6466961383819,
        nms_mean: 22.90183797121048,
        nms_median: 13.800194025039673,
        nms_p95: 80.12389595508573,
        inference_mean: 112.46599115928014,
        inference_median: 102.47527289390564,
        inference_p95: 191.0681047201156,
        total_mean: 131.14542557477952,
        total_median: 120.85098648071288,
        total_p95: 217.9157746076584,
        spread: 0.1204598896461692,
      },
      {
        run: "S2048",
        batch: 4,
        precision: 0.6716134727375146,
        recall: 0.5572618200737712,
        ap50: 0.5872586717134842,
        map: 0.3506621934533039,
        bpr: 0.9655821323394777,
        occupancy: 0.4493929147720337,
        ap75: 0.3625425015070326,
        area: 0.3139810801905919,
        center: 0.971929100337986,
        recall25: 0.7325266389741737,
        n: 450,
        peak_mib: 759.43505859375,
        fps: 7.054366700011888,
        end_to_end_fps: 6.066014760322524,
        pre_mean: 23.096710178587173,
        pre_median: 20.51948380470276,
        pre_p95: 38.03960466384888,
        forward_mean: 113.0141393184662,
        forward_median: 107.4908525943756,
        forward_p95: 167.53181715011593,
        nms_mean: 28.742029948764376,
        nms_median: 14.093384265899658,
        nms_p95: 112.70729660987853,
        inference_mean: 141.75616926723058,
        inference_median: 125.3953423500061,
        inference_p95: 265.6947929382321,
        total_mean: 164.8528794458177,
        total_median: 148.30437850952148,
        total_p95: 295.5642669916153,
        spread: 0.0945278075592441,
      },
      {
        run: "D1024",
        batch: 4,
        precision: 0.6004782413104713,
        recall: 0.4921916266026012,
        ap50: 0.5076807259772746,
        map: 0.2942354028504638,
        bpr: 0.9712066650390624,
        occupancy: 0.421304851770401,
        ap75: 0.2975296587409755,
        area: 0.3143610525015206,
        center: 0.9759023710622048,
        recall25: 0.6443922701824093,
        n: 450,
        peak_mib: 280.7978515625,
        fps: 11.470755780090828,
        end_to_end_fps: 8.894051158455817,
        pre_mean: 25.25648913383484,
        pre_median: 24.13810110092163,
        pre_p95: 45.84634041786194,
        forward_mean: 63.15938425593906,
        forward_median: 60.78251552581787,
        forward_p95: 101.14932565689084,
        nms_mean: 24.018829557630752,
        nms_median: 14.906830310821531,
        nms_p95: 81.49459021091457,
        inference_mean: 87.17821381356981,
        inference_median: 80.33294200897217,
        inference_p95: 168.67470986843108,
        total_mean: 112.43470294740465,
        total_median: 105.15698885917664,
        total_p95: 200.51825249195093,
        spread: 0.0727708441167425,
      },
      {
        run: "D1536",
        batch: 4,
        precision: 0.6616451120772147,
        recall: 0.5585798320830255,
        ap50: 0.584452865966153,
        map: 0.3455823538714454,
        bpr: 0.971155047416687,
        occupancy: 0.425452709197998,
        ap75: 0.352971759317923,
        area: 0.3080028139643597,
        center: 0.9767795866766428,
        recall25: 0.7283727650352176,
        n: 450,
        peak_mib: 343.28173828125,
        fps: 8.779725172496827,
        end_to_end_fps: 7.5470100665094915,
        pre_mean: 18.604022971259223,
        pre_median: 14.869879245758057,
        pre_p95: 44.64279820919037,
        forward_mean: 76.954088528951,
        forward_median: 74.16643118858337,
        forward_p95: 122.75882415771478,
        nms_mean: 36.94469307899475,
        nms_median: 16.489960193634033,
        nms_p95: 125.46854205131528,
        inference_mean: 113.89878160794576,
        inference_median: 95.60661029815674,
        inference_p95: 237.45947153568252,
        total_mean: 132.502804579205,
        total_median: 113.32013392448424,
        total_p95: 259.239506793022,
        spread: 0.0656912211928877,
      },
      {
        run: "D2048",
        batch: 4,
        precision: 0.6681807368140303,
        recall: 0.5622580132977425,
        ap50: 0.5906193382141065,
        map: 0.3521138910274793,
        bpr: 0.9655821323394777,
        occupancy: 0.4493929147720337,
        ap75: 0.3636664026901787,
        area: 0.3139810801905919,
        center: 0.971929100337986,
        recall25: 0.7403441781263707,
        n: 600,
        peak_mib: 759.2802734375,
        fps: 6.763973844492135,
        end_to_end_fps: 5.86306085622071,
        pre_mean: 22.71729023138682,
        pre_median: 20.5023889541626,
        pre_p95: 37.23403158187865,
        forward_mean: 100.91258162021636,
        forward_median: 99.11424708366394,
        forward_p95: 149.43713912963867,
        nms_mean: 46.92950396299362,
        nms_median: 18.286097764968872,
        nms_p95: 172.78047590255727,
        inference_mean: 147.84208558320998,
        inference_median: 125.6716446876526,
        inference_p95: 304.1650762319561,
        total_mean: 170.55937581459682,
        total_median: 148.2067677974701,
        total_p95: 326.12267112731905,
        spread: 0.10013611170155,
      },
    ],
    groups: [
      {
        group: "Sparse",
        n_images: 96,
        sequences: 28,
        gt: 1459,
        patches: 13.65625,
        area: 0.1854212882587448,
        q25: 0.1127387152777777,
        median: 0.1719714506172839,
        q75: 0.2412712191358024,
        covered: 1398,
        center: 0.958190541466758,
        macro: 0.9472518120747592,
        recall: 0.7491432488005483,
        rho: 0.5117631811733508,
        rho_mp: 0.2836897318693299,
        area_lo: 0.1523345187767,
        area_hi: 0.2154050759753674,
        center_lo: 0.9377024299892184,
        center_hi: 0.9763682262363044,
        recall_lo: 0.6681423436135188,
        recall_hi: 0.819103151889439,
        box50: 0.9554489376285128,
        box75: 0.890335846470185,
        box90: 0.7758738862234407,
      },
      {
        group: "Medium",
        n_images: 341,
        sequences: 62,
        gt: 21948,
        patches: 23.240469208211145,
        area: 0.3104946191303718,
        q25: 0.2486496913580247,
        median: 0.3096547067901234,
        q75: 0.3644868827160496,
        covered: 21412,
        center: 0.9755786404228176,
        macro: 0.9733693524293532,
        recall: 0.7365135775469291,
        rho: 0.437945919442573,
        rho_mp: 0.0287446843890972,
        area_lo: 0.2868807766036305,
        area_hi: 0.3341717111619787,
        center_lo: 0.9698192407986952,
        center_hi: 0.9810208400424986,
        recall_lo: 0.7171647008982643,
        recall_hi: 0.7532062634520875,
        box50: 0.9749863313285948,
        box75: 0.9506560962274468,
        box90: 0.9111080736285766,
      },
      {
        group: "Dense",
        n_images: 111,
        sequences: 33,
        gt: 15352,
        patches: 30.216216216216218,
        area: 0.4063642635691246,
        q25: 0.3409288194444443,
        median: 0.4076967592592596,
        q75: 0.4720052083333332,
        covered: 15049,
        center: 0.9802631578947368,
        macro: 0.980770431166858,
        recall: 0.690333507034914,
        rho: 0.2434578926996308,
        rho_mp: 0.0040327801057256,
        area_lo: 0.3837171625486221,
        area_hi: 0.4256014532624941,
        center_lo: 0.9731004862591232,
        center_hi: 0.9859936774315294,
        recall_lo: 0.66963282790908,
        recall_hi: 0.7196344031196593,
        box50: 0.9807191245440332,
        box75: 0.9629364252214696,
        box90: 0.9372720166753518,
      },
      {
        group: "All",
        n_images: 548,
        sequences: 76,
        gt: 38759,
        patches: 22.974452554744527,
        area: 0.3080028139643597,
        q25: 0.2284553433641974,
        median: 0.3091483410493828,
        q75: 0.3835961612654321,
        covered: 37859,
        center: 0.9767795866766428,
        macro: 0.9702931405056704,
        recall: 0.7186975928171522,
        rho: 0.6608965388581796,
        rho_mp: 0.4557767614111518,
        area_lo: 0.2805924263236684,
        area_hi: 0.3326901170288447,
        center_lo: 0.9713905374383084,
        center_hi: 0.9812148790208602,
        recall_lo: 0.702516527757318,
        recall_hi: 0.7374629890881339,
        box50: 0.9765215820841612,
        box75: 0.9532495678423076,
        box90: 0.916380711576666,
      },
    ],
    head_comparison: [
      {
        size: 1024,
        delta_ap_points: -0.2990613046764179,
        default_ms: 87.17821381356981,
        sparse_ms: 89.83791998386383,
        latency_ratio: 0.9703943928046004,
      },
      {
        size: 1536,
        delta_ap_points: -0.17625605067778105,
        default_ms: 113.89878160794576,
        sparse_ms: 112.46599115928014,
        latency_ratio: 1.0127397663408881,
      },
      {
        size: 2048,
        delta_ap_points: -0.14516975741754035,
        default_ms: 147.84208558320998,
        sparse_ms: 141.75616926723058,
        latency_ratio: 1.0429322853985041,
      },
    ],
  },
};
const charts = [
  {
    group: "Training and Evaluation",
    key: "01_training",
    title: "Training and Validation",
    short: "Training losses and validation AP are tracked over 50 epochs.",
    caption:
      "The lines track four training losses and validation AP over 50 epochs. Validation AP50 rose from 17.3 to 58.4 points.",
  },
  {
    group: "Training and Evaluation",
    key: "02_classes",
    title: "Class Performance",
    short: "AP ranges from 17.59 for awning-tricycles to 62.93 for cars.",
    caption:
      "The highest AP was for car (62.93). The lowest was for awning-tricycle (17.59).",
  },
  {
    group: "Training and Evaluation",
    key: "03_precision_recall",
    title: "Precision and Recall",
    short: "The curves show how precision changes with recall at IoU 0.50.",
    caption:
      "Precision envelopes use scored predictions at IoU 0.50. Class-specific curves show how recall changes as the score threshold is relaxed.",
  },
  {
    group: "Region Selection",
    key: "04_area_count",
    title: "Object Count and Selected Area",
    short:
      "Each point represents one validation image. Selected area tends to rise with object count.",
    caption:
      "Selected area tends to increase with object count (Spearman ρ = 0.66). Each dot corresponds to one validation image.",
  },
  {
    group: "Region Selection",
    key: "05_area_groups",
    title: "Selected Area by Group",
    short:
      "Median selected area rises from 17.20% in sparse scenes to 40.77% in dense scenes.",
    caption:
      "Median selected area rises from 17.20% in sparse images to 40.77% in dense images. Overlapping patches contribute once.",
  },
  {
    group: "Region Selection",
    key: "06_coverage",
    title: "Coverage and Recall",
    short:
      "Patches cover 97.68% of centers, while 71.87% of annotations have a match at the display threshold.",
    caption:
      "Across the full split, 97.68% of centers were covered and 71.87% of labels had a detection at the display threshold. The error bars show 95% intervals from resampling image sequences.",
  },
  {
    group: "Accuracy and Efficiency",
    key: "07_resolution",
    title: "Resolution and AP",
    short:
      "SparseHead AP rose from 29.12 to 35.07 as the input size increased from 1,024 to 2,048 pixels.",
    caption:
      "With SparseHead, AP changed from 29.12 at 1,024 pixels to 35.07 at 2,048 pixels. The same checkpoint was used throughout.",
  },
  {
    group: "Accuracy and Efficiency",
    key: "08_tradeoff",
    title: "Accuracy and Latency",
    short:
      "Six configurations show how accuracy varies with forward and NMS latency.",
    caption:
      "AP uses the full validation split. The horizontal axis shows mean forward and NMS latency on a balanced timing subset of 150 images. Timing on a shared GPU varies across trials.",
  },
  {
    group: "Accuracy and Efficiency",
    key: "09_heads",
    title: "Head Comparison",
    short:
      "At 1,536 pixels, the default and sparse heads averaged 113.9 and 112.5 ms per image, respectively.",
    caption:
      "At 1,536 pixels, the default head took 113.9 ms per image and SparseHead took 112.5 ms, including NMS. Both configurations used Fast AdaSlicer.",
  },
  {
    group: "Detection Analysis",
    key: "10_size_recall",
    title: "Recall by Object Size",
    short:
      "Tiny-object recall rose from 36.09% to 58.67% across the tested input sizes.",
    caption:
      "Tiny, small, medium and large are separated at 256, 1,024 and 9,216 source-image pixels of box area. Tiny-object recall changed from 36.09% to 58.67% across the input range.",
  },
  {
    group: "Detection Analysis",
    key: "11_misses",
    title: "Missed Detections",
    short:
      "Of 10,903 unmatched objects, 858 had centers outside the selected regions.",
    caption:
      "858 of 10,903 unmatched targets had centers outside the selected regions. The largest diagnostic group comprised 5,642 labels with a low-score match after applying the spatial checks.",
  },
  {
    group: "Detection Analysis",
    key: "12_confusion",
    title: "Confusion Matrix",
    short:
      "The background column represents misses and the background row represents false positives.",
    caption:
      "Rows show the distribution of predictions for each true class under class-independent geometric matching. The background column counts misses and the background row describes false positives. Percentages are rounded.",
  },
];
