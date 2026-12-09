(function () {
  var count = 0;
  var countNode = document.getElementById("basket-count");
  var buttons = document.querySelectorAll("[data-add]");

  buttons.forEach(function (button) {
    button.addEventListener("click", function () {
      count += 1;
      if (countNode) countNode.textContent = String(count);
      button.setAttribute("data-added", "true");
      button.textContent = "Added";
      window.setTimeout(function () {
        button.removeAttribute("data-added");
        button.textContent = button.closest(".lot-row") ? "Add" : "Add to basket";
      }, 1600);
    });
  });

  var form = document.getElementById("newsletter-form");
  var status = document.getElementById("form-status");

  if (form && status) {
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var input = form.querySelector('input[type="email"]');
      var value = input ? input.value.trim() : "";
      if (!value || value.indexOf("@") === -1) {
        status.textContent = "Enter an email address so we know where to send it.";
        if (input) input.focus();
        return;
      }
      status.textContent = "You are on the list. The next email goes out on Friday.";
      form.reset();
    });
  }

  var year = document.getElementById("year");
  if (year) year.textContent = String(new Date().getFullYear());
})();
