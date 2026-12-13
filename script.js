const STORAGE_KEY = "gooo-planner-itinerary-v2";
const LEGACY_STORAGE_KEY = "gooo-planner-itinerary-v1";
const LOGO_STORAGE_KEY = "gooo-planner-logo-v1";
const MAX_DAYS = 7;
const MAX_STORAGE_CHARACTERS = 3_800_000;
const MAX_LOGO_CHARACTERS = 1_100_000;

const tripForm = document.getElementById("tripForm");
const destinationInput = document.getElementById("destination");
const tripDateInput = document.getElementById("tripDate");
const daysCountInput = document.getElementById("daysCount");
const tripSummary = document.getElementById("tripSummary");
const dayList = document.getElementById("dayList");
const brandMark = document.getElementById("brandMark");
const logoInput = document.getElementById("logoInput");
const importItineraryInput = document.getElementById("importItineraryInput");
const editModeButton = document.getElementById("editModeButton");
const addDayButton = document.getElementById("addDayButton");
const activityDialog = document.getElementById("activityDialog");
const activityForm = document.getElementById("activityForm");
const activityImageInput = document.getElementById("activityImage");
const photoPreview = document.getElementById("photoPreview");
const photoPreviewImage = document.getElementById("photoPreviewImage");
const dialogTitle = document.getElementById("dialogTitle");
const toast = document.getElementById("toast");
const exportMenu = document.getElementById("exportMenu");

let editing = false;
let draggedActivity = null;
let selectedImage = "";
let toastTimer;

function createId() {
  return globalThis.crypto?.randomUUID?.() ?? `item-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function todayAsISO() {
  const date = new Date();
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60_000).toISOString().slice(0, 10);
}

function makeDefaultActivities() {
  return [
    { id: createId(), name: "Chợ Bến Thành", area: "Quận 1, TP. Hồ Chí Minh", time: "08:00", duration: 1, notes: "", image: "assets/places/ben-thanh.svg" },
    { id: createId(), name: "Dinh Độc Lập", area: "Quận 1, TP. Hồ Chí Minh", time: "09:30", duration: 1.5, notes: "", image: "assets/places/independence-palace.svg" },
    { id: createId(), name: "Nhà hát Thành phố", area: "Quận 1, TP. Hồ Chí Minh", time: "15:00", duration: 1.5, notes: "", image: "assets/places/opera-house.svg" },
    { id: createId(), name: "Nhà thờ Đức Bà", area: "Quận 1, TP. Hồ Chí Minh", time: "17:00", duration: 1, notes: "", image: "assets/places/notre-dame.svg" },
    { id: createId(), name: "Phố đi bộ Nguyễn Huệ", area: "Quận 1, TP. Hồ Chí Minh", time: "19:00", duration: 2, notes: "", image: "assets/places/nguyen-hue.svg" },
  ];
}

function makeDay(index, activities = []) {
  const titles = ["Một ngày ở trung tâm TP. HCM", "Thư giãn và khám phá", "Ẩm thực địa phương", "Một ngày thong thả"];
  return { id: createId(), title: titles[index % titles.length], activities };
}

function makeDefaultState(overrides = {}) {
  return {
    destination: overrides.destination ?? "TP. Hồ Chí Minh",
    tripDate: overrides.tripDate ?? todayAsISO(),
    days: [makeDay(0, makeDefaultActivities())],
  };
}

function notify(message) {
  toast.textContent = message;
  toast.classList.add("visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("visible"), 3000);
}

function normalizeState(value) {
  if (!value || typeof value !== "object" || !Array.isArray(value.days) || value.days.length === 0) {
    throw new TypeError("Invalid saved itinerary");
  }

  const days = value.days.slice(0, MAX_DAYS).map((day, index) => {
    if (!day || typeof day !== "object") throw new TypeError("Invalid saved day");
    const activities = Array.isArray(day.activities) ? day.activities.map((activity) => {
      if (!activity || typeof activity !== "object" || typeof activity.name !== "string") {
        throw new TypeError("Invalid saved activity");
      }
      const duration = Number(activity.duration);
      return {
        id: typeof activity.id === "string" ? activity.id : createId(),
        name: activity.name.slice(0, 100),
        area: typeof activity.area === "string" ? activity.area.slice(0, 120) : "",
        time: typeof activity.time === "string" ? activity.time : "",
        duration: Number.isFinite(duration) && duration > 0 ? duration : 1,
        notes: typeof activity.notes === "string" ? activity.notes.slice(0, 300) : "",
        image: typeof activity.image === "string"
          && activity.image.length <= 1_100_000
          && (/^assets\/places\/[a-z-]+\.svg$/.test(activity.image) || /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(activity.image))
          ? activity.image
          : "",
      };
    }) : [];

    return {
      id: typeof day.id === "string" ? day.id : createId(),
      title: typeof day.title === "string" && day.title.trim() ? day.title.slice(0, 70) : makeDay(index).title,
      activities,
    };
  });

  return {
    destination: typeof value.destination === "string" && value.destination.trim() ? value.destination.slice(0, 60) : "TP. Hồ Chí Minh",
    tripDate: typeof value.tripDate === "string" ? value.tripDate : todayAsISO(),
    days,
  };
}

function loadState() {
  let saved;
  try {
    saved = localStorage.getItem(STORAGE_KEY);
  } catch (error) {
    notify("Không thể đọc bộ nhớ trình duyệt; đã mở lịch mẫu mới.");
    return makeDefaultState();
  }

  if (saved) {
    try {
      return normalizeState(JSON.parse(saved));
    } catch (error) {
      notify("Lịch đã lưu bị lỗi định dạng; đã mở lịch mẫu mới.");
      return makeDefaultState();
    }
  }

  let legacy;
  try {
    legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
  } catch (error) {
    notify("Không thể đọc lịch cũ trên thiết bị.");
    return makeDefaultState();
  }
  if (!legacy) return makeDefaultState();

  let previousState;
  try {
    previousState = normalizeState(JSON.parse(legacy));
  } catch (error) {
    notify("Không thể chuyển đổi lịch cũ; dữ liệu gốc vẫn được giữ trên thiết bị.");
    return makeDefaultState();
  }

  const starterActivities = [
    { name: "Nhà thờ Đức Bà", time: "08:30", duration: 1.5 },
    { name: "Bưu điện Thành phố", time: "10:15", duration: 0.5 },
    { name: "Chợ Bến Thành", time: "11:30", duration: 1.5 },
  ];
  const isOldStarter = previousState.days.length === 2
    && /hcm|hồ chí minh/i.test(previousState.destination)
    && previousState.days[0].title === "Khám phá trung tâm"
    && previousState.days[1].title === "Thư giãn và khám phá"
    && previousState.days[0].activities.length === starterActivities.length
    && previousState.days[0].activities.every((activity, index) => {
      const starter = starterActivities[index];
      return activity.name === starter.name
        && activity.area === "Quận 1, TP. Hồ Chí Minh"
        && activity.time === starter.time
        && activity.duration === starter.duration
        && activity.notes === ""
        && activity.image === "";
    })
    && previousState.days[1].activities.length === 0;
  const migratedState = isOldStarter
    ? makeDefaultState({
      destination: previousState.destination,
      tripDate: previousState.tripDate,
    })
    : previousState;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(migratedState));
  } catch (error) {
    notify("Đã mở lịch cũ nhưng chưa thể lưu bản cập nhật vào trình duyệt.");
  }
  return migratedState;
}

let state = loadState();
let savedLogo = loadSavedLogo();
applyLogo(savedLogo);

function loadSavedLogo() {
  try {
    const logo = localStorage.getItem(LOGO_STORAGE_KEY) ?? "";
    if (logo.length <= MAX_LOGO_CHARACTERS && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(logo)) return logo;
    if (logo) notify("Logo đã lưu không đúng định dạng và chưa được hiển thị.");
  } catch (error) {
    notify("Không thể đọc logo đã lưu trên thiết bị.");
  }
  return "";
}

function applyLogo(imageData) {
  brandMark.replaceChildren();
  if (!imageData) {
    brandMark.textContent = "G";
    return;
  }
  const image = document.createElement("img");
  image.src = imageData;
  image.alt = "";
  brandMark.append(image);
}

function saveAndRender(message = "Đã lưu lịch trình trên thiết bị này.") {
  const serializedState = JSON.stringify(state);
  if (serializedState.length > MAX_STORAGE_CHARACTERS) {
    render();
    notify("Lịch và ảnh vượt quá dung lượng lưu. Hãy gỡ bớt ảnh hoặc chọn ảnh nhỏ hơn.");
    return;
  }

  try {
    localStorage.setItem(STORAGE_KEY, serializedState);
  } catch (error) {
    render();
    notify("Không thể lưu vào trình duyệt. Hãy kiểm tra dung lượng hoặc quyền lưu trữ.");
    return;
  }
  render();
  notify(message);
}

function formatDuration(hours) {
  const minutes = Math.round(Number(hours) * 60);
  const wholeHours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  if (wholeHours && remainingMinutes) return `${wholeHours} giờ ${remainingMinutes} phút`;
  if (wholeHours) return `${wholeHours} giờ`;
  return `${remainingMinutes} phút`;
}

function formatTripDate(value) {
  if (!value) return "Chưa chọn ngày";
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return "Chưa chọn ngày";
  return new Intl.DateTimeFormat("vi-VN", { day: "numeric", month: "long", year: "numeric" }).format(date);
}

function makeButton(label, className, onClick, title = label) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.textContent = label;
  button.setAttribute("aria-label", title);
  button.title = title;
  button.addEventListener("click", onClick);
  return button;
}

function renderActivity(day, activity, index) {
  const card = document.createElement("article");
  card.className = "activity-card";
  card.classList.toggle("is-editing", editing);
  card.draggable = editing;
  card.dataset.activityId = activity.id;
  card.dataset.dayId = day.id;

  const photo = document.createElement("div");
  photo.className = "activity-photo";
  if (activity.image) {
    const image = document.createElement("img");
    image.src = activity.image;
    image.alt = `Ảnh địa điểm ${activity.name}`;
    image.loading = "lazy";
    image.onerror = () => {
      photo.replaceChildren();
      photo.classList.add("is-placeholder");
      photo.textContent = "⌖";
    };
    photo.append(image);
  } else {
    photo.classList.add("is-placeholder");
    photo.textContent = "⌖";
    photo.setAttribute("aria-label", `Chưa có ảnh cho ${activity.name}`);
  }

  const time = document.createElement("div");
  time.className = `activity-time${activity.time ? "" : " no-time"}`;
  time.textContent = activity.time || "◷";
  time.setAttribute("aria-label", activity.time ? `Bắt đầu lúc ${activity.time}` : "Chưa đặt giờ");

  const copy = document.createElement("div");
  copy.className = "activity-copy";
  const name = document.createElement("h4");
  name.textContent = activity.name;
  copy.append(name);

  const meta = document.createElement("div");
  meta.className = "activity-meta";
  if (activity.area) {
    const area = document.createElement("span");
    area.textContent = `⌖ ${activity.area}`;
    meta.append(area);
  }
  const duration = document.createElement("span");
  duration.textContent = `◷ ${formatDuration(activity.duration)}`;
  meta.append(duration);
  copy.append(meta);

  if (activity.notes) {
    const notes = document.createElement("p");
    notes.className = "activity-notes";
    notes.textContent = activity.notes;
    copy.append(notes);
  }

  card.append(time, copy, photo);
  if (editing) {
    const actions = document.createElement("div");
    actions.className = "activity-actions";
    actions.append(
      makeButton("↑", "icon-button", () => moveActivity(day.id, activity.id, -1), "Di chuyển lên"),
      makeButton("↓", "icon-button", () => moveActivity(day.id, activity.id, 1), "Di chuyển xuống"),
      makeButton("✎", "icon-button", () => openActivityDialog(day.id, activity), "Sửa hoạt động"),
      makeButton("×", "icon-button delete-button", () => removeActivity(day.id, activity.id), "Xóa hoạt động"),
    );
    card.append(actions);

    card.addEventListener("dragstart", (event) => {
      draggedActivity = { dayId: day.id, activityId: activity.id };
      card.classList.add("is-dragging");
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", activity.id);
    });
    card.addEventListener("dragend", () => {
      card.classList.remove("is-dragging");
      draggedActivity = null;
      document.querySelectorAll(".drag-target").forEach((item) => item.classList.remove("drag-target"));
    });
    card.addEventListener("dragover", (event) => {
      event.preventDefault();
      card.classList.add("drag-target");
      event.dataTransfer.dropEffect = "move";
    });
    card.addEventListener("dragleave", () => card.classList.remove("drag-target"));
    card.addEventListener("drop", (event) => {
      event.preventDefault();
      card.classList.remove("drag-target");
      if (draggedActivity) moveActivityToPosition(draggedActivity.dayId, draggedActivity.activityId, day.id, index);
    });
  }

  return card;
}

function renderDay(day, index) {
  const card = document.createElement("article");
  card.className = "day-card";
  card.dataset.dayId = day.id;

  const heading = document.createElement("div");
  heading.className = "day-heading";
  const main = document.createElement("div");
  main.className = "day-heading-main";
  const icon = document.createElement("span");
  icon.className = "day-icon";
  icon.setAttribute("aria-hidden", "true");
  icon.textContent = index === 0 ? "☀" : "☾";
  const title = document.createElement("h3");
  const titleButton = makeButton(`Ngày ${index + 1} – ${day.title}`, "day-title-button", () => renameDay(day.id), `Đổi tên ngày ${index + 1}`);
  title.append(titleButton);
  main.append(icon, title);
  heading.append(main);

  if (editing) {
    const actions = document.createElement("div");
    actions.className = "day-actions";
    if (state.days.length > 1) {
      actions.append(makeButton("×", "icon-button day-action-button", () => removeDay(day.id), `Xóa ngày ${index + 1}`));
    }
    heading.append(actions);
  }

  const activities = document.createElement("div");
  activities.className = "activity-list";
  activities.setAttribute("aria-label", `Hoạt động ngày ${index + 1}`);
  if (day.activities.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty-day";
    empty.textContent = "Chưa có hoạt động. Thêm địa điểm để bắt đầu lên kế hoạch.";
    activities.append(empty);
  } else {
    const columnHeadings = document.createElement("div");
    columnHeadings.className = "activity-column-headings";
    columnHeadings.setAttribute("aria-hidden", "true");
    columnHeadings.innerHTML = "<span>Thời gian</span><span>Địa điểm</span><span>Hình ảnh</span>";
    activities.append(columnHeadings);
    day.activities.forEach((activity, activityIndex) => activities.append(renderActivity(day, activity, activityIndex)));
  }

  const addButton = makeButton("＋ Thêm địa điểm / hoạt động", "add-stop-button", () => openActivityDialog(day.id));
  card.append(heading, activities, addButton);
  return card;
}

function render() {
  destinationInput.value = state.destination;
  tripDateInput.value = state.tripDate;
  daysCountInput.value = Math.min(state.days.length, MAX_DAYS);

  const dayLabel = state.days.length === 1 ? "1 ngày" : `${state.days.length} ngày`;
  tripSummary.textContent = `${state.destination} · ${dayLabel} · ${formatTripDate(state.tripDate)}`;
  dayList.replaceChildren(...state.days.map(renderDay));

  editModeButton.setAttribute("aria-pressed", String(editing));
  editModeButton.innerHTML = editing ? "✓ <span>Hoàn tất</span>" : "✎ <span>Chỉnh sửa</span>";
  addDayButton.disabled = state.days.length >= MAX_DAYS;
  addDayButton.title = addDayButton.disabled ? `Lịch trình tối đa ${MAX_DAYS} ngày` : "Thêm ngày mới";
}

function openActivityDialog(dayId, activity = null) {
  activityForm.reset();
  activityImageInput.value = "";
  selectedImage = activity?.image ?? "";
  photoPreviewImage.src = selectedImage;
  photoPreview.hidden = !selectedImage;
  document.getElementById("activityId").value = activity?.id ?? "";
  document.getElementById("activityDayId").value = dayId;
  document.getElementById("activityName").value = activity?.name ?? "";
  document.getElementById("activityArea").value = activity?.area ?? "";
  document.getElementById("activityTime").value = activity?.time ?? "";
  document.getElementById("activityDuration").value = activity?.duration ?? 1;
  document.getElementById("activityNotes").value = activity?.notes ?? "";
  dialogTitle.textContent = activity ? "Chỉnh sửa hoạt động" : "Thêm địa điểm";
  activityDialog.showModal();
  document.getElementById("activityName").focus();
}

function compressPhoto(file) {
  const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
  if (!allowedTypes.includes(file.type)) {
    return Promise.reject(new Error("Chỉ hỗ trợ ảnh JPG, PNG hoặc WebP."));
  }
  if (file.size > 12 * 1024 * 1024) {
    return Promise.reject(new Error("Ảnh gốc phải nhỏ hơn 12 MB."));
  }

  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const maxDimension = 1200;
      const scale = Math.min(1, maxDimension / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(image.naturalWidth * scale);
      canvas.height = Math.round(image.naturalHeight * scale);
      const context = canvas.getContext("2d");
      if (!context) {
        reject(new Error("Trình duyệt không thể xử lý ảnh này."));
        return;
      }

      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => {
        if (!blob) {
          reject(new Error("Không thể nén ảnh. Hãy thử chọn ảnh khác."));
          return;
        }
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("Không thể đọc ảnh đã chọn."));
        reader.readAsDataURL(blob);
      }, "image/jpeg", 0.78);
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Không thể mở ảnh đã chọn."));
    };
    image.src = objectUrl;
  });
}

function moveActivity(dayId, activityId, direction) {
  const day = state.days.find((item) => item.id === dayId);
  const index = day?.activities.findIndex((item) => item.id === activityId) ?? -1;
  const nextIndex = index + direction;
  if (!day || index < 0 || nextIndex < 0 || nextIndex >= day.activities.length) return;
  [day.activities[index], day.activities[nextIndex]] = [day.activities[nextIndex], day.activities[index]];
  saveAndRender("Đã sắp xếp lại lịch trình.");
}

function moveActivityToPosition(sourceDayId, activityId, targetDayId, targetIndex) {
  const sourceDay = state.days.find((item) => item.id === sourceDayId);
  const targetDay = state.days.find((item) => item.id === targetDayId);
  const sourceIndex = sourceDay?.activities.findIndex((item) => item.id === activityId) ?? -1;
  if (!sourceDay || !targetDay || sourceIndex < 0) return;

  const [activity] = sourceDay.activities.splice(sourceIndex, 1);
  const insertionIndex = sourceDayId === targetDayId && sourceIndex < targetIndex ? targetIndex - 1 : targetIndex;
  targetDay.activities.splice(Math.max(0, Math.min(insertionIndex, targetDay.activities.length)), 0, activity);
  saveAndRender("Đã cập nhật thứ tự địa điểm.");
}

function removeActivity(dayId, activityId) {
  const day = state.days.find((item) => item.id === dayId);
  if (!day) return;
  day.activities = day.activities.filter((item) => item.id !== activityId);
  saveAndRender("Đã xóa hoạt động.");
}

function renameDay(dayId) {
  const day = state.days.find((item) => item.id === dayId);
  if (!day) return;
  const title = window.prompt("Tên cho ngày này:", day.title);
  if (title === null) return;
  const trimmed = title.trim();
  if (!trimmed) {
    notify("Tên ngày không được để trống.");
    return;
  }
  day.title = trimmed.slice(0, 70);
  saveAndRender("Đã cập nhật tên ngày.");
}

function removeDay(dayId) {
  if (state.days.length <= 1) return;
  const day = state.days.find((item) => item.id === dayId);
  if (!day || !window.confirm(`Xóa “${day.title}” cùng tất cả hoạt động trong ngày?`)) return;
  state.days = state.days.filter((item) => item.id !== dayId);
  daysCountInput.value = state.days.length;
  saveAndRender("Đã xóa ngày khỏi lịch trình.");
}

function hasActivities() {
  return state.days.some((day) => day.activities.length > 0);
}

tripForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (hasActivities() && !window.confirm("Tạo lịch trình mới sẽ thay lịch hiện tại. Bạn có muốn tiếp tục không?")) return;

  const destination = destinationInput.value.trim();
  const tripDate = tripDateInput.value;
  const numberOfDays = Number(daysCountInput.value);
  if (!destination || !tripDate) {
    notify("Vui lòng kiểm tra điểm đến và ngày đi.");
    return;
  }

  const isHoChiMinh = /hcm|hồ chí minh/i.test(destination);
  const days = Array.from({ length: numberOfDays }, (_, index) => makeDay(index, index === 0 && isHoChiMinh ? makeDefaultActivities() : []));
  state = { destination, tripDate, days };
  editing = false;
  saveAndRender("Đã tạo lịch trình mới.");
});

document.getElementById("editModeButton").addEventListener("click", () => {
  editing = !editing;
  render();
  notify(editing ? "Chọn một hoạt động để sửa, xóa hoặc sắp xếp." : "Đã thoát chế độ chỉnh sửa.");
});

addDayButton.addEventListener("click", () => {
  if (state.days.length >= MAX_DAYS) {
    notify(`Lịch trình tối đa ${MAX_DAYS} ngày.`);
    return;
  }
  state.days.push(makeDay(state.days.length));
  editing = true;
  daysCountInput.value = state.days.length;
  saveAndRender("Đã thêm ngày mới.");
});

activityForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const formData = new FormData(activityForm);
  const dayId = String(formData.get("activityDayId"));
  const activityId = String(formData.get("activityId"));
  const day = state.days.find((item) => item.id === dayId);
  const name = String(formData.get("activityName") ?? "").trim();
  const duration = Number(formData.get("activityDuration"));
  if (!day || !name || !Number.isFinite(duration) || duration <= 0 || duration > 24) {
    notify("Vui lòng nhập tên địa điểm và thời lượng hợp lệ.");
    return;
  }

  const updatedActivity = {
    id: activityId || createId(),
    name: name.slice(0, 100),
    area: String(formData.get("activityArea") ?? "").trim().slice(0, 120),
    time: String(formData.get("activityTime") ?? ""),
    duration,
    notes: String(formData.get("activityNotes") ?? "").trim().slice(0, 300),
    image: selectedImage,
  };

  if (activityId) {
    const index = day.activities.findIndex((item) => item.id === activityId);
    if (index < 0) {
      notify("Không tìm thấy hoạt động cần chỉnh sửa.");
      return;
    }
    day.activities[index] = updatedActivity;
  } else {
    day.activities.push(updatedActivity);
  }

  activityDialog.close();
  saveAndRender(activityId ? "Đã cập nhật hoạt động." : "Đã thêm địa điểm vào lịch trình.");
});

document.getElementById("closeDialog").addEventListener("click", () => activityDialog.close());
document.getElementById("cancelDialog").addEventListener("click", () => activityDialog.close());
document.getElementById("removePhoto").addEventListener("click", () => {
  selectedImage = "";
  activityImageInput.value = "";
  photoPreviewImage.removeAttribute("src");
  photoPreview.hidden = true;
});

activityImageInput.addEventListener("change", async () => {
  const file = activityImageInput.files?.[0];
  if (!file) return;
  try {
    selectedImage = await compressPhoto(file);
    photoPreviewImage.src = selectedImage;
    photoPreview.hidden = false;
    notify("Đã thêm ảnh. Ảnh sẽ được lưu cùng lịch trình trên thiết bị.");
  } catch (error) {
    activityImageInput.value = "";
    notify(error instanceof Error ? error.message : "Không thể xử lý ảnh.");
  }
});

logoInput.addEventListener("change", async () => {
  const file = logoInput.files?.[0];
  if (!file) return;
  try {
    const image = await compressPhoto(file);
    if (image.length > MAX_LOGO_CHARACTERS) throw new Error("Logo vẫn quá lớn sau khi nén. Hãy chọn ảnh khác.");
    try {
      localStorage.setItem(LOGO_STORAGE_KEY, image);
    } catch (error) {
      throw new Error("Không đủ dung lượng trên thiết bị để lưu logo.");
    }
    savedLogo = image;
    applyLogo(savedLogo);
    notify("Đã lưu logo trên thiết bị này.");
  } catch (error) {
    notify(error instanceof Error ? error.message : "Không thể lưu logo.");
  } finally {
    logoInput.value = "";
  }
});

importItineraryInput.addEventListener("change", async () => {
  const file = importItineraryInput.files?.[0];
  if (!file) return;
  try {
    if (file.size > 8 * 1024 * 1024) throw new Error("Tệp lịch trình phải nhỏ hơn 8 MB.");
    let importedFile;
    try {
      importedFile = JSON.parse(await file.text());
    } catch (error) {
      throw new Error("Tệp không phải JSON hợp lệ.");
    }
    let importedState;
    try {
      importedState = normalizeState(importedFile?.itinerary ?? importedFile);
    } catch (error) {
      throw new Error("Tệp không chứa lịch trình hợp lệ.");
    }
    const serializedState = JSON.stringify(importedState);
    if (serializedState.length > MAX_STORAGE_CHARACTERS) throw new Error("Lịch trình vượt quá dung lượng lưu cho phép.");
    if (hasActivities() && !window.confirm("Mở lịch trình này sẽ thay lịch đang dùng. Bạn có muốn tiếp tục không?")) return;
    try {
      localStorage.setItem(STORAGE_KEY, serializedState);
    } catch (error) {
      throw new Error("Không thể lưu lịch trình này vào bộ nhớ thiết bị.");
    }
    state = importedState;
    editing = false;
    render();
    notify("Đã mở lịch trình từ tệp.");
  } catch (error) {
    notify(error instanceof Error ? error.message : "Không thể mở tệp lịch trình.");
  } finally {
    importItineraryInput.value = "";
  }
});

activityDialog.addEventListener("click", (event) => {
  const bounds = activityDialog.getBoundingClientRect();
  const outside = event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom;
  if (outside) activityDialog.close();
});

document.getElementById("exportPdf").addEventListener("click", () => {
  exportMenu.open = false;
  window.print();
});

document.getElementById("exportJson").addEventListener("click", () => {
  const documentData = {
    app: "Gooo Planner",
    exportedAt: new Date().toISOString(),
    itinerary: state,
  };
  const blob = new Blob([JSON.stringify(documentData, null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `gooo-planner-${state.tripDate || todayAsISO()}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  exportMenu.open = false;
  notify("Đã tải file lịch trình JSON.");
});

document.addEventListener("click", (event) => {
  if (!exportMenu.contains(event.target)) exportMenu.open = false;
});

render();
