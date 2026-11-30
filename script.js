document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('contact-form');
    const submitButton = document.getElementById('submit-button');
    const statusDiv = document.getElementById('form-status');
    const messageInput = document.getElementById('message');
    const messageCounter = document.getElementById('message-counter');
    const buttonText = document.querySelector('.button-text');
    const buttonLoader = document.querySelector('.button-loader');

    // Счётчик символов для textarea
    if (messageInput && messageCounter) {
        messageInput.addEventListener('input', () => {
            messageCounter.textContent = `${messageInput.value.length} / 1500`;
        });
    }

    // Обработка отправки формы
    form.addEventListener('submit', async (event) => {
        event.preventDefault();

        // 1. Клиентская валидация
        if (!form.checkValidity()) {
            form.reportValidity();
            return;
        }

        // 2. Собираем данные (включая новые поля)
        const formData = new FormData(form);
        const payload = {
            name: formData.get('name')?.trim(),
            email: formData.get('email')?.trim(),
            phone: formData.get('phone')?.trim() || '',
            subject: formData.get('subject'),
            group: formData.get('group')?.trim(),
            message: formData.get('message')?.trim(),
            consent: formData.get('consent') === 'on',
            website: formData.get('website')?.trim() || ''
        };

        // 3. Блокируем кнопку
        submitButton.disabled = true;
        buttonText.hidden = true;
        buttonLoader.hidden = false;
        statusDiv.textContent = '';
        statusDiv.className = 'form-status';

        try {
            const response = await fetch('/api/contact', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            const result = await response.json();

            if (response.ok) {
                // Успех
                statusDiv.textContent = '✅ Сообщение отправлено! Мы свяжемся с вами.';
                statusDiv.classList.add('form-status--success');
                form.reset();
                if (messageCounter) messageCounter.textContent = '0 / 1500';

                // --- ЗАДАНИЕ 17: Блокировка на 30 секунд ---
                let timeLeft = 30;
                buttonText.hidden = false;
                buttonLoader.hidden = true;
                buttonText.textContent = `Подождите ${timeLeft} сек...`;
                
                const timerId = setInterval(() => {
                    timeLeft--;
                    buttonText.textContent = `Подождите ${timeLeft} сек...`;
                    
                    if (timeLeft <= 0) {
                        clearInterval(timerId);
                        buttonText.textContent = 'Отправить сообщение';
                        submitButton.disabled = false;
                    }
                }, 1000);
                // -------------------------------------------

            } else {
                // Ошибка от сервера
                statusDiv.textContent = `❌ Ошибка: ${result.error || 'Не удалось отправить сообщение.'}`;
                statusDiv.classList.add('form-status--error');
                // Возвращаем кнопку в строй сразу
                submitButton.disabled = false;
                buttonText.hidden = false;
                buttonLoader.hidden = true;
            }
        } catch (error) {
            console.error('Ошибка сети:', error);
            statusDiv.textContent = '❌ Ошибка сети. Проверьте соединение.';
            statusDiv.classList.add('form-status--error');
            // Возвращаем кнопку в строй сразу
            submitButton.disabled = false;
            buttonText.hidden = false;
            buttonLoader.hidden = true;
        }
    });
});
