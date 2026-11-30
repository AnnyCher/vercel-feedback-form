export const config = {
  runtime: 'edge'
};

const limits = {
  name: 60,
  email: 120,
  phone: 25,
  group: 15,
  message: 1500
};

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff"
    }
  });
}

function normalize(value, maxLength) {
  return String(value ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, maxLength);
}

function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(value);
}

function isPhone(value) {
  return value === "" || /^[0-9+() -]{7,25}$/.test(value);
}

export default async function handler(request) {
  if (request.method !== "POST") {
    return json({ error: "Используйте POST-запрос." }, 405);
  }

  const requestOrigin = request.headers.get("origin");
  const currentOrigin = new URL(request.url).origin;
  if (requestOrigin && requestOrigin !== currentOrigin) {
    return json({ error: "Запрос с другого сайта запрещён." }, 403);
  }

  const contentType = request.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    return json({ error: "Ожидается JSON." }, 415);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Некорректные данные формы." }, 400);
  }

  if (normalize(body.website, 200)) {
    return json({ message: "Сообщение успешно отправлено." });
  }

  const name = normalize(body.name, limits.name);
  const email = normalize(body.email, limits.email).toLowerCase();
  const phone = normalize(body.phone, limits.phone);
  const subject = normalize(body.subject, 50);
  const group = normalize(body.group, limits.group);
  const message = normalize(body.message, limits.message);
  const consent = body.consent === true;

  // Базовая валидация
  if (name.length < 2) return json({ error: "Имя должно содержать минимум 2 символа." }, 400);
  if (!isEmail(email)) return json({ error: "Укажите корректный адрес электронной почты." }, 400);
  if (!isPhone(phone)) return json({ error: "Проверьте формат телефона." }, 400);
  if (message.length < 10) return json({ error: "Сообщение должно содержать минимум 10 символов." }, 400);
  if (!consent) return json({ error: "Необходимо подтвердить согласие." }, 400);

  // ЗАДАНИЕ 16: Серверная проверка Темы
  const allowedSubjects = ["Учебный вопрос", "Техническая проблема", "Другое"];
  if (!subject || !allowedSubjects.includes(subject)) {
    return json({ error: "Выберите корректную тему обращения." }, 400);
  }

  // ЗАДАНИЕ 17: Серверная проверка Номера группы по регулярному выражению
  // Разрешаем буквы (рус/англ), цифры и дефис, от 2 до 15 символов
  const groupRegex = /^[А-Яа-яA-Za-z0-9-]{2,15}$/;
  if (!group || !groupRegex.test(group)) {
    return json({ error: "Некорректный номер группы. Используйте буквы, цифры и дефис." }, 400);
  }

  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!botToken || !chatId) {
    console.error("Telegram environment variables are missing");
    return json({ error: "Сервис отправки пока не настроен." }, 500);
  }

  const sentAt = new Intl.DateTimeFormat("ru-RU", {
    dateStyle: "medium",
    timeStyle: "medium",
    timeZone: "Europe/Moscow"
  }).format(new Date());

  // ЗАДАНИЕ 16: Обновленный текст для Telegram
  const telegramText = [
    "📩 Новое обращение с сайта",
    "",
    `Имя: ${name}`,
    `Email: ${email}`,
    `Телефон: ${phone || "не указан"}`,
    `Группа: ${group}`,
    `Тема: ${subject}`,
    "",
    "Сообщение:",
    message,
    "",
    `Время: ${sentAt}`
  ].join("\n");

  try {
    const telegramResponse = await fetch(
      `https://api.telegram.org/bot${botToken}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text: telegramText
        })
      }
    );

    const telegramResult = await telegramResponse.json().catch(() => null);
    if (!telegramResponse.ok || !telegramResult?.ok) {
      console.error("Telegram API rejected the message", telegramResult?.description);
      return json({ error: "Telegram не принял сообщение." }, 502);
    }
  } catch (error) {
    console.error("Telegram request failed", error);
    return json({ error: "Не удалось связаться с сервисом отправки." }, 502);
  }

  return json({ message: "Спасибо! Сообщение отправлено администратору." });
}
