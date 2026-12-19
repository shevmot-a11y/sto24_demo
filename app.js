// Интерактивная логика сайта автотехцентра «СТО 24» (Симферополь, ул. Объездная, 13)

(function () {
  const DATA = window.STO24_DATA;
  if (!DATA) return;

  const state = {
    activeCategory: 'all',
    searchQuery: '',
    selectedServiceIds: new Set(),
    galleryFilter: 'all',
    lightboxIndex: 0,
    filteredPhotos: DATA.photos.slice(),
    reviewFilter: 'all',
    showAllReviews: false,
    selectedTimeSlot: '09:00–12:00',
    lastBookingText: '',
    bookingInView: false,
    bookingSubmitted: false
  };

  const fmtPrice = (num) => new Intl.NumberFormat('ru-RU').format(num) + ' ₽';

  // ---------- Toast ----------
  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
  }

  // ---------- Live Status (UTC+3 Simferopol) ----------
  function updateLiveStatus() {
    const statusText = document.getElementById('liveStatusText');
    if (!statusText) return;
    const now = new Date();
    const utcHours = now.getUTCHours();
    const simfHour = (utcHours + 3) % 24;
    if (simfHour >= 9 && simfHour < 20) {
      statusText.textContent = 'Открыто сейчас · до 20:00 + 24/7';
    } else {
      statusText.textContent = 'Ночная смена 24/7 · по звонку';
    }
  }

  // ---------- Header Scroll & Mobile Menu ----------
  function initNavigation() {
    const header = document.getElementById('header');
    const burger = document.getElementById('burgerBtn');
    const mobileMenu = document.getElementById('mobileMenu');

    window.addEventListener('scroll', () => {
      if (window.scrollY > 24) header.classList.add('scrolled');
      else header.classList.remove('scrolled');
    }, { passive: true });

    if (burger && mobileMenu) {
      burger.addEventListener('click', () => {
        const isOpen = mobileMenu.classList.toggle('open');
        burger.classList.toggle('open', isOpen);
        burger.setAttribute('aria-expanded', String(isOpen));
      });

      mobileMenu.querySelectorAll('a, button').forEach((el) => {
        el.addEventListener('click', () => {
          mobileMenu.classList.remove('open');
          burger.classList.remove('open');
          burger.setAttribute('aria-expanded', 'false');
        });
      });
    }

    document.querySelectorAll('[data-open-booking]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const bookingEl = document.getElementById('booking');
        if (bookingEl) bookingEl.scrollIntoView({ behavior: 'smooth' });
        if (btn.dataset.promo === 'true') {
          showToast('Акция активирована: выберите услуги от 2 000 ₽ для подарка 🎁');
        }
      });
    });

    document.querySelectorAll('[data-copy]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const text = btn.dataset.copy;
        if (navigator.clipboard) {
          navigator.clipboard.writeText(text).then(() => showToast('Скопировано: ' + text));
        } else {
          showToast(text);
        }
      });
    });
  }

  // ---------- Phone Input Mask ----------
  function applyPhoneMask(input) {
    if (!input) return;
    input.addEventListener('input', () => {
      let digits = input.value.replace(/\D/g, '');
      if (digits.startsWith('8')) digits = '7' + digits.slice(1);
      if (!digits.startsWith('7') && digits.length > 0) digits = '7' + digits;
      digits = digits.slice(0, 11);

      let formatted = '';
      if (digits.length > 0) formatted = '+' + digits[0];
      if (digits.length > 1) formatted += ' (' + digits.slice(1, 4);
      if (digits.length >= 4) formatted += ')';
      if (digits.length > 4) formatted += ' ' + digits.slice(4, 7);
      if (digits.length > 7) formatted += '-' + digits.slice(7, 9);
      if (digits.length > 9) formatted += '-' + digits.slice(9, 11);

      input.value = formatted;
    });
  }

  function isPhoneValid(val) {
    return val.replace(/\D/g, '').length >= 11;
  }

  // ---------- Prices & Calculator ----------
  function renderCategoryTabs() {
    const container = document.getElementById('priceCategoryTabs');
    if (!container) return;
    container.innerHTML = DATA.categories.map((cat) => {
      const count = cat.id === 'all'
        ? DATA.services.length
        : DATA.services.filter((s) => s.category === cat.id).length;
      return `
        <button type="button" class="cat-tab ${state.activeCategory === cat.id ? 'active' : ''}" data-cat="${cat.id}" role="tab">
          ${cat.label} (${count})
        </button>
      `;
    }).join('');

    container.querySelectorAll('.cat-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeCategory = btn.dataset.cat;
        renderCategoryTabs();
        renderServices();
      });
    });
  }

  function renderServices() {
    const grid = document.getElementById('servicesGrid');
    const empty = document.getElementById('servicesEmpty');
    if (!grid) return;

    const q = state.searchQuery.trim().toLowerCase();
    const list = DATA.services.filter((s) => {
      const catMatch = state.activeCategory === 'all' || s.category === state.activeCategory;
      const qMatch = !q || s.name.toLowerCase().includes(q) || s.description.toLowerCase().includes(q);
      return catMatch && qMatch;
    });

    if (list.length === 0) {
      grid.innerHTML = '';
      if (empty) empty.hidden = false;
      return;
    }

    if (empty) empty.hidden = true;
    grid.innerHTML = list.map((s) => {
      const isSelected = state.selectedServiceIds.has(s.id);
      return `
        <article class="service-card ${isSelected ? 'selected' : ''}" data-service-id="${s.id}">
          <div>
            <div class="service-card-top">
              <h3 class="service-name">${s.name}</h3>
              ${s.popular ? '<span class="service-popular">Часто берут</span>' : ''}
            </div>
            <p class="service-desc">${s.description}</p>
          </div>
          <div class="service-card-bottom">
            <div class="service-price">
              ${s.unit}
              <span class="service-unit">${s.unitNote}</span>
            </div>
            <button type="button" class="service-select-btn" data-toggle-service="${s.id}">
              ${isSelected ? '✓ В записи' : '+ В расчёт'}
            </button>
          </div>
        </article>
      `;
    }).join('');

    grid.querySelectorAll('[data-toggle-service]').forEach((btn) => {
      btn.addEventListener('click', () => toggleService(btn.dataset.toggleService));
    });
  }

  function toggleService(id) {
    if (state.selectedServiceIds.has(id)) {
      state.selectedServiceIds.delete(id);
    } else {
      state.selectedServiceIds.add(id);
    }
    syncSelectionUI();
  }

  function syncSelectionUI() {
    renderServices();
    renderBookingServiceChips();

    const selected = DATA.services.filter((s) => state.selectedServiceIds.has(s.id));
    const total = selected.reduce((acc, s) => acc + s.price, 0);
    const threshold = DATA.brand.promo.threshold;
    const remaining = Math.max(0, threshold - total);
    const giftUnlocked = total >= threshold;

    // Booking Summary Card
    const listEl = document.getElementById('bookingSelectedList');
    const clearBtn = document.getElementById('clearSelectedServices');
    const totalEl = document.getElementById('bookingTotalAmount');
    const giftBox = document.getElementById('giftProgressBox');
    const giftText = document.getElementById('giftProgressText');
    const giftFill = document.getElementById('giftBarFill');

    if (listEl) {
      if (selected.length === 0) {
        listEl.innerHTML = '<p class="selected-empty">Услуги ещё не выбраны — отметьте их справа или в прайс-листе выше.</p>';
        if (clearBtn) clearBtn.hidden = true;
        if (totalEl) totalEl.textContent = 'по прайсу';
      } else {
        listEl.innerHTML = selected.map((s) => `
          <div class="selected-row">
            <span>${s.name}</span>
            <div>
              <strong>${s.unit}</strong>
              <button type="button" aria-label="Убрать ${s.name}" data-remove-service="${s.id}">✕</button>
            </div>
          </div>
        `).join('');
        listEl.querySelectorAll('[data-remove-service]').forEach((b) => {
          b.addEventListener('click', () => toggleService(b.dataset.removeService));
        });
        if (clearBtn) clearBtn.hidden = false;
        if (totalEl) totalEl.textContent = 'от ' + fmtPrice(total);
      }
    }

    if (giftBox && giftText && giftFill) {
      const pct = Math.min(100, Math.round((total / threshold) * 100));
      giftFill.style.width = pct + '%';
      giftBox.classList.toggle('unlocked', giftUnlocked);
      if (giftUnlocked) {
        giftText.innerHTML = '🎉 <strong>Подарок разблокирован!</strong> Зимняя незамерзайка 5 л бесплатно к вашему ремонту.';
      } else if (total > 0) {
        giftText.innerHTML = `🎁 До подарка (незамерзайка 5 л) осталось <strong>${fmtPrice(remaining)}</strong>`;
      } else {
        giftText.innerHTML = '🎁 Добавьте услуги от <strong>2 000 ₽</strong> — и получите <strong>незамерзайку 5 л в подарок!</strong>';
      }
    }

    // Floating Calculator Bar
    const bar = document.getElementById('floatingCalcBar');
    const barCount = document.getElementById('calcBarCount');
    const barSum = document.getElementById('calcBarSum');
    const barGift = document.getElementById('calcBarGift');

    if (bar) {
      bar.hidden = selected.length === 0 || state.bookingInView || state.bookingSubmitted;
      if (barCount) barCount.textContent = String(selected.length);
      if (barSum) barSum.textContent = 'от ' + fmtPrice(total);
      if (barGift) {
        barGift.classList.toggle('unlocked', giftUnlocked);
        barGift.textContent = giftUnlocked
          ? '🎁 Подарок: незамерзайка 5 л!'
          : `Ещё ${fmtPrice(remaining)} до подарка`;
      }
    }
  }

  function initFloatingBarObserver() {
    const bookingSection = document.getElementById('booking');
    if (!bookingSection || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver((entries) => {
      state.bookingInView = entries[0].isIntersecting;
      const bar = document.getElementById('floatingCalcBar');
      if (bar) {
        bar.hidden = state.selectedServiceIds.size === 0 || state.bookingInView || state.bookingSubmitted;
      }
    }, { threshold: 0.15 });
    observer.observe(bookingSection);
  }

  function renderExtraWorksAndBrands() {
    const extraEl = document.getElementById('extraWorksChips');
    if (extraEl) {
      extraEl.innerHTML = DATA.extraWorks.map((w) => `<span class="extra-chip">✓ ${w}</span>`).join('');
    }
    const brandsEl = document.getElementById('carBrandsList');
    if (brandsEl) {
      brandsEl.innerHTML = DATA.carBrands.map((b) => `<span class="brand-pill">${b}</span>`).join('');
    }
  }

  // ---------- Photo Gallery & Lightbox ----------
  function renderGallery() {
    const grid = document.getElementById('galleryGrid');
    if (!grid) return;

    state.filteredPhotos = state.galleryFilter === 'all'
      ? DATA.photos.slice()
      : DATA.photos.filter((p) => p.category === state.galleryFilter);

    grid.innerHTML = state.filteredPhotos.map((p, idx) => `
      <button type="button" class="gallery-item ${p.featured && state.galleryFilter === 'all' && idx < 2 ? 'featured' : ''}" data-photo-idx="${idx}">
        <img src="${p.url}" alt="${p.title}" loading="lazy" referrerpolicy="no-referrer">
        <span class="gallery-zoom-badge" aria-hidden="true">⤢</span>
        <div class="gallery-item-overlay">
          <div class="gallery-item-title">${p.title}</div>
          <div class="gallery-item-cap">${p.caption}</div>
        </div>
      </button>
    `).join('');

    grid.querySelectorAll('[data-photo-idx]').forEach((btn) => {
      btn.addEventListener('click', () => openLightbox(Number(btn.dataset.photoIdx)));
    });
  }

  function openLightbox(index) {
    const lb = document.getElementById('lightbox');
    if (!lb || !state.filteredPhotos.length) return;
    state.lightboxIndex = (index + state.filteredPhotos.length) % state.filteredPhotos.length;
    const photo = state.filteredPhotos[state.lightboxIndex];

    document.getElementById('lightboxImg').src = photo.url;
    document.getElementById('lightboxImg').alt = photo.title;
    document.getElementById('lightboxTitle').textContent = photo.title;
    document.getElementById('lightboxDesc').textContent = photo.caption;
    document.getElementById('lightboxCounter').textContent = `${state.lightboxIndex + 1} / ${state.filteredPhotos.length}`;

    lb.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function closeLightbox() {
    const lb = document.getElementById('lightbox');
    if (!lb) return;
    lb.hidden = true;
    document.body.style.overflow = '';
  }

  function initGallery() {
    renderGallery();
    document.querySelectorAll('[data-gallery-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.galleryFilter = btn.dataset.galleryFilter;
        document.querySelectorAll('[data-gallery-filter]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        renderGallery();
      });
    });

    document.getElementById('lightboxClose')?.addEventListener('click', closeLightbox);
    document.getElementById('lightboxPrev')?.addEventListener('click', () => openLightbox(state.lightboxIndex - 1));
    document.getElementById('lightboxNext')?.addEventListener('click', () => openLightbox(state.lightboxIndex + 1));

    document.getElementById('lightbox')?.addEventListener('click', (e) => {
      if (e.target.id === 'lightbox') closeLightbox();
    });

    document.addEventListener('keydown', (e) => {
      const lb = document.getElementById('lightbox');
      if (!lb || lb.hidden) return;
      if (e.key === 'Escape') closeLightbox();
      if (e.key === 'ArrowLeft') openLightbox(state.lightboxIndex - 1);
      if (e.key === 'ArrowRight') openLightbox(state.lightboxIndex + 1);
    });
  }

  // ---------- Reviews ----------
  function renderReviewTopics() {
    const el = document.getElementById('reviewTopics');
    if (!el) return;
    el.innerHTML = DATA.reviewTopics.map((t) => `
      <span class="topic-pill">${t.label} <strong>${t.score}%</strong></span>
    `).join('');
  }

  function renderReviews() {
    const grid = document.getElementById('reviewsGrid');
    const toggleBtn = document.getElementById('toggleMoreReviews');
    if (!grid) return;

    const filtered = state.reviewFilter === 'all'
      ? DATA.reviews
      : DATA.reviews.filter((r) => r.tag === state.reviewFilter);

    const visibleCount = state.showAllReviews ? filtered.length : 6;
    const list = filtered.slice(0, visibleCount);

    grid.innerHTML = list.map((r) => {
      const initials = r.author.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase();
      const stars = '★'.repeat(r.rating) + '☆'.repeat(5 - r.rating);
      return `
        <article class="review-card">
          <div class="review-head">
            <div class="review-author-wrap">
              <div class="review-avatar">${initials}</div>
              <div>
                <span class="review-author">${r.author}</span>
                <span class="review-meta">${r.badge} · ${r.date}</span>
              </div>
            </div>
            <span class="review-tag">${r.tagLabel}</span>
          </div>
          <div class="review-stars" aria-label="${r.rating} из 5">${stars}</div>
          <p class="review-text">${r.text}</p>
          ${r.reply ? `
            <div class="review-reply">
              <strong>Официальный ответ СТО 24</strong>
              ${r.reply}
            </div>
          ` : ''}
        </article>
      `;
    }).join('');

    if (toggleBtn) {
      if (filtered.length <= 6) {
        toggleBtn.hidden = true;
      } else {
        toggleBtn.hidden = false;
        toggleBtn.textContent = state.showAllReviews
          ? 'Свернуть отзывы'
          : `Показать ещё отзывы (${filtered.length - 6})`;
      }
    }
  }

  function initReviews() {
    renderReviewTopics();
    renderReviews();

    document.querySelectorAll('[data-review-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.reviewFilter = btn.dataset.reviewFilter;
        state.showAllReviews = false;
        document.querySelectorAll('[data-review-filter]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        renderReviews();
      });
    });

    document.getElementById('toggleMoreReviews')?.addEventListener('click', () => {
      state.showAllReviews = !state.showAllReviews;
      renderReviews();
    });
  }

  // ---------- Booking Forms ----------
  function renderBookingServiceChips() {
    const container = document.getElementById('bookingServiceChips');
    if (!container) return;
    container.innerHTML = DATA.services.map((s) => {
      const active = state.selectedServiceIds.has(s.id);
      return `
        <button type="button" class="service-chip-btn ${active ? 'active' : ''}" data-chip-service="${s.id}">
          ${active ? '✓ ' : ''}${s.name} · ${s.unit}
        </button>
      `;
    }).join('');

    container.querySelectorAll('[data-chip-service]').forEach((btn) => {
      btn.addEventListener('click', () => toggleService(btn.dataset.chipService));
    });
  }

  function initBooking() {
    // Default date = today
    const dateInput = document.getElementById('bookDate');
    if (dateInput) {
      const today = new Date().toISOString().split('T')[0];
      dateInput.value = today;
      dateInput.min = today;
    }

    // Time slots
    document.querySelectorAll('.time-slot').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedTimeSlot = btn.dataset.slot;
        document.querySelectorAll('.time-slot').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
      });
    });

    // Clear buttons
    const clearAll = () => {
      state.selectedServiceIds.clear();
      syncSelectionUI();
    };
    document.getElementById('clearSelectedServices')?.addEventListener('click', clearAll);
    document.getElementById('calcBarClear')?.addEventListener('click', clearAll);

    // Search
    const searchInput = document.getElementById('priceSearch');
    if (searchInput) {
      searchInput.addEventListener('input', () => {
        state.searchQuery = searchInput.value;
        renderServices();
      });
    }

    document.getElementById('resetPriceFilter')?.addEventListener('click', () => {
      state.activeCategory = 'all';
      state.searchQuery = '';
      if (searchInput) searchInput.value = '';
      renderCategoryTabs();
      renderServices();
    });

    // Phone masks
    applyPhoneMask(document.getElementById('quickPhone'));
    applyPhoneMask(document.getElementById('bookPhone'));

    // Hero Quick Form Submit
    const heroForm = document.getElementById('heroQuickForm');
    const heroSuccess = document.getElementById('heroQuickSuccess');
    if (heroForm && heroSuccess) {
      heroForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const phoneInput = document.getElementById('quickPhone');
        const phoneErr = document.getElementById('quickPhoneError');
        const service = document.getElementById('quickService').value;
        const car = document.getElementById('quickCar').value.trim() || 'Не указан';

        if (!isPhoneValid(phoneInput.value)) {
          phoneInput.classList.add('invalid');
          phoneErr.textContent = 'Введите корректный номер телефона (+7 ...)';
          phoneInput.focus();
          return;
        }
        phoneInput.classList.remove('invalid');
        phoneErr.textContent = '';

        const ticket = 'STO24-' + Math.floor(1000 + Math.random() * 9000);
        try {
          localStorage.setItem('sto24_last_quick', JSON.stringify({ ticket, service, car, phone: phoneInput.value, createdAt: new Date().toISOString() }));
        } catch (_) {}

        document.getElementById('heroQuickSuccessText').innerHTML =
          `Номер заявки <strong>#${ticket}</strong>.<br>Услуга: <strong>${service}</strong> (${car}).<br>Мастер перезвонит на <strong>${phoneInput.value}</strong> в течение 10 минут.`;

        heroForm.hidden = true;
        heroSuccess.hidden = false;
        showToast('Экспресс-заявка #' + ticket + ' принята!');
      });

      document.getElementById('heroQuickReset')?.addEventListener('click', () => {
        heroForm.reset();
        heroForm.hidden = false;
        heroSuccess.hidden = true;
      });
    }

    // Main Booking Form Submit
    const mainForm = document.getElementById('mainBookingForm');
    const confirmBox = document.getElementById('bookingConfirmation');
    if (mainForm && confirmBox) {
      mainForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const carEl = document.getElementById('bookCar');
        const dateEl = document.getElementById('bookDate');
        const nameEl = document.getElementById('bookName');
        const phoneEl = document.getElementById('bookPhone');
        const commentEl = document.getElementById('bookComment');

        let hasError = false;
        const setErr = (el, errId, msg) => {
          const errNode = document.getElementById(errId);
          if (msg) {
            el.classList.add('invalid');
            if (errNode) errNode.textContent = msg;
            hasError = true;
          } else {
            el.classList.remove('invalid');
            if (errNode) errNode.textContent = '';
          }
        };

        setErr(carEl, 'bookCarError', carEl.value.trim().length < 2 ? 'Укажите марку или модель авто' : '');
        setErr(dateEl, 'bookDateError', !dateEl.value ? 'Выберите дату визита' : '');
        setErr(nameEl, 'bookNameError', nameEl.value.trim().length < 2 ? 'Введите ваше имя' : '');
        setErr(phoneEl, 'bookPhoneError', !isPhoneValid(phoneEl.value) ? 'Введите полный номер телефона' : '');

        if (hasError) return;

        const selected = DATA.services.filter((s) => state.selectedServiceIds.has(s.id));
        const total = selected.reduce((acc, s) => acc + s.price, 0);
        const servicesText = selected.length ? selected.map((s) => s.name).join(', ') : 'Диагностика / консультация на месте';
        const hasGift = total >= DATA.brand.promo.threshold;
        const ticketId = '#STO24-' + Math.floor(1000 + Math.random() * 9000);

        const formattedDate = dateEl.value.split('-').reverse().join('.');
        const bookingRecord = {
          ticketId,
          servicesText,
          total,
          hasGift,
          car: carEl.value.trim(),
          date: formattedDate,
          slot: state.selectedTimeSlot,
          name: nameEl.value.trim(),
          phone: phoneEl.value,
          comment: commentEl.value.trim()
        };

        try {
          localStorage.setItem('sto24_last_booking', JSON.stringify(bookingRecord));
        } catch (_) {}

        state.lastBookingText = [
          `Заявка в СТО 24 (${ticketId})`,
          `Клиент: ${bookingRecord.name}, ${bookingRecord.phone}`,
          `Авто: ${bookingRecord.car}`,
          `Дата и время: ${bookingRecord.date}, ${bookingRecord.slot}`,
          `Услуги: ${bookingRecord.servicesText}`,
          total > 0 ? `Ориентировочно: от ${fmtPrice(total)}${hasGift ? ' (+ Подарок: незамерзайка 5 л)' : ''}` : '',
          bookingRecord.comment ? `Комментарий: ${bookingRecord.comment}` : ''
        ].filter(Boolean).join('\n');

        document.getElementById('confirmTicketId').textContent = ticketId;
        document.getElementById('confirmDetails').innerHTML = `
          <div class="confirm-row"><span>Клиент</span><strong>${bookingRecord.name} · ${bookingRecord.phone}</strong></div>
          <div class="confirm-row"><span>Автомобиль</span><strong>${bookingRecord.car}</strong></div>
          <div class="confirm-row"><span>Дата и время</span><strong>${bookingRecord.date}, ${bookingRecord.slot}</strong></div>
          <div class="confirm-row"><span>Услуги</span><strong>${bookingRecord.servicesText}</strong></div>
          <div class="confirm-row"><span>Ориентировочно</span><strong>${total > 0 ? 'от ' + fmtPrice(total) : 'уточнит мастер'}</strong></div>
          ${hasGift ? '<div class="confirm-row"><span>Акция</span><strong style="color:#86efac;">🎁 Незамерзайка 5 л в подарок</strong></div>' : ''}
          ${bookingRecord.comment ? `<div class="confirm-row"><span>Комментарий</span><strong>${bookingRecord.comment}</strong></div>` : ''}
        `;

        mainForm.hidden = true;
        confirmBox.hidden = false;
        state.bookingSubmitted = true;
        syncSelectionUI();
        showToast('Запись ' + ticketId + ' успешно оформлена!');
      });

      document.getElementById('copyBookingSummary')?.addEventListener('click', () => {
        if (navigator.clipboard && state.lastBookingText) {
          navigator.clipboard.writeText(state.lastBookingText).then(() => showToast('Детали заявки скопированы!'));
        }
      });

      document.getElementById('newBookingBtn')?.addEventListener('click', () => {
        mainForm.hidden = false;
        confirmBox.hidden = true;
        state.bookingSubmitted = false;
        syncSelectionUI();
      });
    }
  }

  // ---------- Init ----------
  updateLiveStatus();
  initNavigation();
  renderCategoryTabs();
  renderServices();
  renderExtraWorksAndBrands();
  initGallery();
  initReviews();
  initBooking();
  initFloatingBarObserver();
  syncSelectionUI();
})();
