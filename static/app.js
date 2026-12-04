let token = localStorage.getItem("token");

// --- Утилиты для показа сообщений ---
function showError(msg) {
    const box = document.getElementById("error-box");
    box.textContent = msg; 
    box.classList.remove("hidden");
    setTimeout(() => box.classList.add("hidden"), 5000);
}

function showSuccess(msg) {
    const box = document.getElementById("success-box");
    box.textContent = msg;
    box.classList.remove("hidden");
    setTimeout(() => box.classList.add("hidden"), 3000);
}

// --- Авторизация ---
async function checkAuth() {
    if (!token) {
        document.getElementById("login-section").classList.remove("hidden");
        document.getElementById("auth-section").classList.add("hidden");
        return;
    }
    try {
        const res = await fetch("/auth/me", { headers: { "Authorization": "Bearer " + token } });
        if (!res.ok) throw new Error();
        const user = await res.json();
        document.getElementById("current-user").textContent = user.username;
        document.getElementById("login-section").classList.add("hidden");
        document.getElementById("auth-section").classList.remove("hidden");
    } catch (e) {
        logout();
    }
}

async function login() {
    const u = document.getElementById("username").value;
    const p = document.getElementById("password").value;
    const res = await fetch("/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: u, password: p })
    });
    if (res.ok) {
        const data = await res.json();
        token = data.access_token;
        localStorage.setItem("token", token);
        showSuccess("Успешный вход");
        checkAuth();
        loadAds();
    } else {
        const err = await res.json();
        showError(err.detail || "Ошибка входа"); 
    }
}

function logout() {
    token = null;
    localStorage.removeItem("token");
    checkAuth();
    loadAds();
}

async function register() {
    const u = document.getElementById("username").value;
    const p = document.getElementById("password").value;
    const res = await fetch("/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: u, password: p })
    });
    if (res.ok) {
        showSuccess("Регистрация успешна. Теперь войдите.");
    } else {
        showError("Ошибка регистрации (возможно, логин занят)");
    }
}

// --- Работа с объявлениями ---
async function loadAds() {
    const container = document.getElementById("ads-list");
    container.innerHTML = ""; 
    const res = await fetch("/api/ads");
    if (!res.ok) return showError("Не удалось загрузить объявления");
    
    const ads = await res.json();
    if (ads.length === 0) {
        container.textContent = "Объявлений пока нет.";
        return;
    }

    ads.forEach(ad => {
        const div = document.createElement("div");
        div.className = "ad-item";
        
        // Защита от XSS через textContent
        const title = document.createElement("h3");
        title.textContent = ad.title; 
        
        const price = document.createElement("p");
        price.textContent = `Цена: ${ad.price} руб.`;
        
        const status = document.createElement("span");
        status.textContent = `Статус: ${ad.status}`;

        div.appendChild(title);
        div.appendChild(price);
        div.appendChild(status);
        div.appendChild(document.createElement("br"));
        div.appendChild(document.createElement("br"));

        // Кнопки для авторизованных
        if (token) {
            const btnEdit = document.createElement("button");
            btnEdit.textContent = "Редактировать";
            btnEdit.onclick = () => editAd(ad); // Это безопасно для CSP, т.к. задается в JS
            div.appendChild(btnEdit);

            const btnDelete = document.createElement("button");
            btnDelete.textContent = "Удалить";
            btnDelete.onclick = () => deleteAd(ad.id);
            div.appendChild(btnDelete);
        }

        // Кнопка откликов (доступна всем)
        const btnResp = document.createElement("button");
        btnResp.textContent = "Отклики";
        btnResp.onclick = () => showResponses(ad.id);
        div.appendChild(btnResp);

        container.appendChild(div);
    });
}

async function createAd() {
    const title = document.getElementById("new-title").value;
    const price = parseFloat(document.getElementById("new-price").value);
    if (!title || isNaN(price)) return showError("Заполните все поля корректно");

    const res = await fetch("/api/ads", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token },
        body: JSON.stringify({ title, price })
    });

    if (res.ok) {
        showSuccess("Объявление создано");
        document.getElementById("new-title").value = "";
        document.getElementById("new-price").value = "";
    } else if (res.status === 401) {
        showError("Вы не авторизованы");
    } else {
        showError("Ошибка при создании");
    }
}

async function deleteAd(id) {
    if (!confirm("Удалить объявление?")) return;
    const res = await fetch(`/api/ads/${id}`, {
        method: "DELETE",
        headers: { "Authorization": "Bearer " + token }
    });
    if (res.ok) {
        showSuccess("Удалено");
        loadAds();
    } else if (res.status === 403) {
        showError("Вы не можете удалять чужие объявления");
    } else if (res.status === 404) {
        showError("Объявление не найдено");
    } else {
        showError("Ошибка удаления");
    }
}

async function editAd(ad) {
    const newTitle = prompt("Новое название:", ad.title);
    if (newTitle === null) return; // Если нажали отмену в названии, отменяем всё

    const newPriceStr = prompt("Новая цена:", ad.price);
    if (newPriceStr === null) return; 
    const newPrice = parseFloat(newPriceStr);
    if (isNaN(newPrice) || newPrice <= 0) {
        return showError("Цена должна быть положительным числом");
    }

    const newStatus = prompt("Новый статус (active/sold):", ad.status);
    if (newStatus === null) return;
    
    if (newStatus !== "active" && newStatus !== "sold") {
        return showError("Статус должен быть 'active' или 'sold'");
    }

    const res = await fetch(`/api/ads/${ad.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token },
        body: JSON.stringify({ title: newTitle, price: newPrice, status: newStatus })
    });

    if (res.ok) {
        showSuccess("Обновлено");
        // loadAds() вызовется через SSE, но если SSE не настроен, можно оставить
        loadAds(); 
    } else if (res.status === 403) {
        showError("Вы не можете редактировать чужое объявление");
    } else {
        showError("Ошибка обновления");
    }
}

// --- Отклики ---
async function showResponses(adId) {
    const res = await fetch(`/api/ads/${adId}/responses`);
    const responses = await res.json();
    
    const content = document.getElementById("modal-content-body");
    content.innerHTML = ""; 
    
    const h4 = document.createElement("h4");
    h4.textContent = "Список откликов:";
    content.appendChild(h4);

    if (responses.length === 0) {
        const p = document.createElement("p");
        p.textContent = "Откликов пока нет.";
        content.appendChild(p);
    } else {
        const ul = document.createElement("ul");
        responses.forEach(r => {
            const li = document.createElement("li");
            li.textContent = `${r.name} (${r.phone}): ${r.message}`; 
            ul.appendChild(li);
        });
        content.appendChild(ul);
    }

    if (token) {
        content.appendChild(document.createElement("hr"));
        
        const h4Add = document.createElement("h4");
        h4Add.textContent = "Оставить отклик:";
        content.appendChild(h4Add);

        const form = document.createElement("div");
        // Здесь инлайн HTML безопасен, так как это статичный текст, а не пользовательские данные
        form.innerHTML = `
            <input type="text" id="resp-name" placeholder="Имя"><br>
            <input type="text" id="resp-phone" placeholder="Телефон"><br>
            <input type="text" id="resp-message" placeholder="Сообщение"><br>
        `;
        content.appendChild(form);

        const btnSubmit = document.createElement("button");
        btnSubmit.textContent = "Отправить отклик";
        btnSubmit.onclick = () => createResponse(adId);
        content.appendChild(btnSubmit);
    }

    document.getElementById("modal-title").textContent = "Отклики на объявление";
    document.getElementById("modal").classList.remove("hidden");
}

async function createResponse(adId) {
    const name = document.getElementById("resp-name").value;
    const phone = document.getElementById("resp-phone").value;
    const message = document.getElementById("resp-message").value;

    const res = await fetch(`/api/ads/${adId}/responses`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token },
        body: JSON.stringify({ name, phone, message })
    });

    if (res.ok) {
        showSuccess("Отклик добавлен");
        showResponses(adId);
    } else if (res.status === 409) {
        showError("Нельзя оставить отклик на проданное объявление");
    } else {
        showError("Ошибка отправки отклика");
    }
}

function closeModal() {
    document.getElementById("modal").classList.add("hidden");
}

// --- SSE (Реальное время) ---
function setupSSE() {
    const eventSource = new EventSource("/api/events");
    
    eventSource.onmessage = function(event) {
        const data = JSON.parse(event.data);
        if (data.type === "ad_created") {
            loadAds();
            showSuccess(`Новое объявление: ${data.ad.title}`);
        } else if (data.type === "ad_deleted") {
            loadAds();
            showSuccess("Объявление удалено");
        }
    };
}

// --- Привязка событий к кнопкам (вместо onclick в HTML) ---
document.addEventListener("DOMContentLoaded", () => {
    document.getElementById("btn-login").addEventListener("click", login);
    document.getElementById("btn-register").addEventListener("click", register);
    document.getElementById("btn-logout").addEventListener("click", logout);
    document.getElementById("btn-create").addEventListener("click", createAd);
    document.getElementById("btn-close-modal").addEventListener("click", closeModal);

    // Инициализация
    setupSSE();
    checkAuth().then(loadAds);
});