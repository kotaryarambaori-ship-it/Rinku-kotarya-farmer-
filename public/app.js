const galleryGrid = document.getElementById("galleryGrid");
const imageDialog = document.getElementById("imageDialog");
const largeImage = document.getElementById("largeImage");
const largeCaption = document.getElementById("largeCaption");
const adminMessage = document.getElementById("adminMessage");
let adminToken = "";

document.getElementById("year").textContent = new Date().getFullYear();
document.getElementById("menuToggle").addEventListener("click", () => {
  document.getElementById("mainNav").classList.toggle("open");
});
document.querySelectorAll("#mainNav a").forEach(link => link.addEventListener("click", () => {
  document.getElementById("mainNav").classList.remove("open");
}));
document.getElementById("dialogClose").addEventListener("click", () => imageDialog.close());

function showImage(item) {
  largeImage.src = item.imageUrl;
  largeImage.alt = item.title;
  largeCaption.textContent = item.title;
  imageDialog.showModal();
}

async function loadGallery() {
  try {
    const response = await fetch("/api/gallery");
    if (!response.ok) throw new Error("Gallery error");
    const items = await response.json();
    galleryGrid.innerHTML = "";
    items.forEach(item => {
      const button = document.createElement("button");
      button.className = "gallery-item";
      button.type = "button";
      const img = document.createElement("img");
      img.src = item.imageUrl;
      img.alt = item.title;
      img.loading = "lazy";
      const caption = document.createElement("span");
      caption.textContent = item.title + (item.sample ? " • नमूना फोटो" : "");
      button.append(img, caption);
      button.addEventListener("click", () => showImage(item));
      galleryGrid.append(button);
    });
  } catch (error) {
    galleryGrid.textContent = "फोटो अभी लोड नहीं हो पाईं। कृपया बाद में देखें।";
  }
}

document.getElementById("loginForm").addEventListener("submit", async event => {
  event.preventDefault();
  adminMessage.textContent = "लॉगिन हो रहा है...";
  try {
    const response = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: document.getElementById("adminPassword").value })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "लॉगिन नहीं हुआ");
    adminToken = data.token;
    document.getElementById("photoForm").hidden = false;
    adminMessage.textContent = "लॉगिन सफल। अब फोटो जोड़ सकते हैं।";
  } catch (error) {
    adminMessage.textContent = error.message;
  }
});

document.getElementById("photoForm").addEventListener("submit", async event => {
  event.preventDefault();
  adminMessage.textContent = "फोटो सेव हो रही है...";
  try {
    const response = await fetch("/api/gallery", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + adminToken },
      body: JSON.stringify({
        title: document.getElementById("photoTitle").value,
        imageUrl: document.getElementById("photoUrl").value
      })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "फोटो सेव नहीं हुई");
    document.getElementById("photoForm").reset();
    adminMessage.textContent = "फोटो जोड़ दी गई।";
    await loadGallery();
  } catch (error) {
    adminMessage.textContent = error.message;
  }
});

loadGallery();
