(() => {
  function switchPanels(selector) {
    const group = $(selector);
    bind(group, (i) => {
      active(group, i);
      Array.from(group.children).forEach((button, j) => {
        const panel = document.getElementById(
          button.getAttribute("aria-controls"),
        );
        panel.hidden = i !== j;
        if (i === j) fade(panel, 140);
      });
    });
  }
  switchPanels("#reasons");
  switchPanels("#caseNav");
})();