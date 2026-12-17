/* ============================================================
   Prosper School — main.js
   Swiper hero slider, animated counters, auto-scroll carousels,
   and read-more toggles. Mirrors the inline scripts of the
   reference site.
   ============================================================ */

/* ---------- Auto-scroll carousel (partners + gallery) ---------- */
function autoScrollCarousel(carouselId) {
  const carousel = document.getElementById(carouselId);
  if (!carousel) return;

  const items = carousel.querySelectorAll(".partner-slide, .gallery-slide");
  if (items.length === 0) return;

  const containerWidth = carousel.clientWidth;
  let totalWidth = 0;
  items.forEach(function (item) {
    totalWidth += item.offsetWidth + 20; // including gap
  });

  const clonesNeeded = Math.ceil((containerWidth * 2) / totalWidth) + 1;
  for (let i = 0; i < clonesNeeded; i++) {
    items.forEach(function (item) {
      carousel.appendChild(item.cloneNode(true));
    });
  }

  let scrollPos = 0;
  const scrollSpeed = 1;

  function scroll() {
    scrollPos += scrollSpeed;
    if (scrollPos >= totalWidth) {
      scrollPos = 0;
    }
    carousel.scrollLeft = scrollPos;
    requestAnimationFrame(scroll);
  }

  requestAnimationFrame(scroll);
}

/* ---------* Animated counters (stats section) ---------- */
function animateCounters() {
  const counters = document.querySelectorAll(".counter");
  const speed = 2000;

  counters.forEach(function (counter) {
    if (counter.classList.contains("counted")) return;

    const target = parseInt(counter.dataset.target, 10);
    const increment = target / (speed / 50);
    let current = 0;

    function updateCount() {
      current += increment;
      if (current < target) {
        counter.textContent = Math.floor(current).toLocaleString();
        setTimeout(updateCount, 50);
      } else {
        counter.textContent = target.toLocaleString();
        counter.classList.add("counted");
      }
    }

    updateCount();
  });
}

/* ---------- Read More / Read Less toggles ---------- */
function initReadMore() {
  const readMoreBtns = document.querySelectorAll(".read-more-btn");
  readMoreBtns.forEach(function (btn) {
    const contentDiv = btn.closest(".notice-content, .event-content");
    if (!contentDiv) return;

    const shortContent = contentDiv.querySelector(".content-short");
    const fullContent = contentDiv.querySelector(".content-full");

    if (
      shortContent &&
      fullContent &&
      shortContent.textContent.replace("...", "") === fullContent.textContent
    ) {
      btn.style.display = "none";
      shortContent.style.display = "none";
      fullContent.style.display = "block";
    }

    btn.addEventListener("click", function () {
      if (fullContent.style.display === "none") {
        shortContent.style.display = "none";
        fullContent.style.display = "block";
        this.textContent = "Read Less";
      } else {
        shortContent.style.display = "block";
        fullContent.style.display = "none";
        this.textContent = "Read More";
      }
    });
  });
}

/* ---------- Initialise everything ---------- */
document.addEventListener("DOMContentLoaded", function () {
  // Auto-scroll carousels
  autoScrollCarousel("partners-carousel");
  autoScrollCarousel("gallery-carousel");

  // Stats counter animation on scroll
  const statsSection = document.querySelector(".stats-section");
  let hasAnimated = false;
  if (statsSection) {
    const observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting && !hasAnimated) {
            hasAnimated = true;
            animateCounters();
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.5 }
    );
    observer.observe(statsSection);
  }

  // Swiper hero slider
  const heroSwiperEl = document.querySelector(".hero .swiper");
  if (typeof Swiper !== "undefined" && heroSwiperEl) {
    new Swiper(heroSwiperEl, {
      loop: true,
      effect: "fade",
      fadeEffect: { crossFade: true },
      speed: 5000,
      autoplay: {
        delay: 5000,
        disableOnInteraction: false,
      },
      pagination: {
        el: ".hero-nav",
        clickable: true,
        bulletClass: "hero-dot",
        bulletActiveClass: "active",
      },
      navigation: {
        nextEl: ".swiper-button-next",
        prevEl: ".swiper-button-prev",
      },
    });
  }

  // Read More toggles
  initReadMore();
});
