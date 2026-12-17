/* ============================================================
   Prosper School — mobile-nav.js
   Mobile navigation toggle + dropdowns + outside click.
   Mirrors js/mobile-nav.js of the reference site.
   ============================================================ */

document.addEventListener("DOMContentLoaded", function () {
  const mobileToggle = document.querySelector(".mobile-toggle");
  const navMenu = document.querySelector("nav > menu");
  const menuItems = document.querySelectorAll("nav menuitem");

  // Toggle mobile menu
  if (mobileToggle && navMenu) {
    mobileToggle.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      navMenu.classList.toggle("show");
      mobileToggle.classList.toggle("active");
    });
  }

  // Toggle dropdowns on mobile
  menuItems.forEach(function (item) {
    const link = item.querySelector("a");
    if (link && item.querySelector("menu")) {
      link.addEventListener("click", function (e) {
        if (window.innerWidth <= 992) {
          e.preventDefault();
          e.stopPropagation();
          item.classList.toggle("show");
        }
      });
    }
  });

  // Close menu on outside click
  document.addEventListener("click", function () {
    if (navMenu) {
      navMenu.classList.remove("show");
    }
    if (mobileToggle) {
      mobileToggle.classList.remove("active");
    }
    menuItems.forEach(function (item) {
      item.classList.remove("show");
    });
  });
});
