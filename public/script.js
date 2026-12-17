const menuToggle = document.querySelector(".menu-toggle");
const navigation = document.querySelector("#site-navigation");
const sparkleCanvas = document.querySelector(".sparkle-canvas");
const countdown = {
  days: document.querySelector("#countdown-days"),
  hours: document.querySelector("#countdown-hours"),
  minutes: document.querySelector("#countdown-minutes"),
  seconds: document.querySelector("#countdown-seconds"),
  note: document.querySelector("#countdown-note"),
};

if (countdown.days && countdown.hours && countdown.minutes && countdown.seconds) {
  const weddingDate = new Date(2027, 4, 29);

  function updateCountdown() {
    const remaining = Math.max(0, weddingDate.getTime() - Date.now());
    const secondsRemaining = Math.floor(remaining / 1000);
    const days = Math.floor(secondsRemaining / 86400);
    const hours = Math.floor((secondsRemaining % 86400) / 3600);
    const minutes = Math.floor((secondsRemaining % 3600) / 60);
    const seconds = secondsRemaining % 60;

    countdown.days.textContent = String(days);
    countdown.hours.textContent = String(hours).padStart(2, "0");
    countdown.minutes.textContent = String(minutes).padStart(2, "0");
    countdown.seconds.textContent = String(seconds).padStart(2, "0");

    if (countdown.note && remaining === 0) {
      countdown.note.textContent = "The day is here!";
    }
  }

  updateCountdown();
  window.setInterval(updateCountdown, 1000);
}

if (
  sparkleCanvas instanceof HTMLCanvasElement &&
  !window.matchMedia("(prefers-reduced-motion: reduce)").matches
) {
  const context = sparkleCanvas.getContext("2d");

  if (context) {
    const particles = Array.from({ length: 50 }, () => ({
      x: Math.random(),
      y: Math.random(),
      radius: 0.7 + Math.random() * 1.3,
      speed: 0.00012 + Math.random() * 0.00025,
      drift: (Math.random() - 0.5) * 0.00008,
      phase: Math.random() * Math.PI * 2,
      shimmer: 0.5 + Math.random() * 0.5,
      sparkle: Math.random() > 0.78,
    }));
    let animationFrame;
    let lastFrameTime = 0;

    function resizeCanvas() {
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      sparkleCanvas.width = Math.round(window.innerWidth * pixelRatio);
      sparkleCanvas.height = Math.round(window.innerHeight * pixelRatio);
      sparkleCanvas.style.width = `${window.innerWidth}px`;
      sparkleCanvas.style.height = `${window.innerHeight}px`;
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    }

    function drawFrame(time) {
      if (document.hidden) {
        animationFrame = undefined;
        return;
      }

      const elapsed = Math.min(time - lastFrameTime, 50);
      lastFrameTime = time;
      context.clearRect(0, 0, window.innerWidth, window.innerHeight);

      particles.forEach((particle) => {
        particle.y += particle.speed * elapsed;
        particle.x += particle.drift * elapsed;
        particle.phase += elapsed * 0.001;

        if (particle.y > 1.02) {
          particle.y = -0.02;
          particle.x = Math.random();
        }
        if (particle.x < -0.02) particle.x = 1.02;
        if (particle.x > 1.02) particle.x = -0.02;

        const x = particle.x * window.innerWidth;
        const y = particle.y * window.innerHeight;
        const alpha = Math.min(0.9, (0.42 + (Math.sin(particle.phase) + 1) * 0.24) * particle.shimmer);

        context.beginPath();
        context.fillStyle = `rgba(255, 220, 145, ${alpha})`;
        context.arc(x, y, particle.radius * 1.2, 0, Math.PI * 2);
        context.fill();

        if (particle.sparkle) {
          context.strokeStyle = `rgba(255, 239, 196, ${alpha * 0.85})`;
          context.lineWidth = 0.9;
          context.beginPath();
          context.moveTo(x - particle.radius * 2.2, y);
          context.lineTo(x + particle.radius * 2.2, y);
          context.moveTo(x, y - particle.radius * 2.2);
          context.lineTo(x, y + particle.radius * 2.2);
          context.stroke();
        }
      });

      animationFrame = window.requestAnimationFrame(drawFrame);
    }

    function startAnimation() {
      if (!document.hidden && animationFrame === undefined) {
        lastFrameTime = performance.now();
        animationFrame = window.requestAnimationFrame(drawFrame);
      }
    }

    function stopAnimation() {
      if (animationFrame !== undefined) {
        window.cancelAnimationFrame(animationFrame);
        animationFrame = undefined;
      }
    }

    function handleVisibilityChange() {
      if (document.hidden) {
        stopAnimation();
      } else {
        startAnimation();
      }
    }

    resizeCanvas();
    startAnimation();
    window.addEventListener("resize", resizeCanvas);
    document.addEventListener("visibilitychange", handleVisibilityChange);
  }
}

if (menuToggle && navigation) {
  menuToggle.addEventListener("click", () => {
    const isExpanded = menuToggle.getAttribute("aria-expanded") === "true";
    menuToggle.setAttribute("aria-expanded", String(!isExpanded));
    navigation.classList.toggle("is-open", !isExpanded);
  });

  navigation.addEventListener("click", (event) => {
    if (event.target instanceof HTMLAnchorElement) {
      menuToggle.setAttribute("aria-expanded", "false");
      navigation.classList.remove("is-open");
    }
  });
}

initRsvpForm();

function initRsvpForm() {
  const lookupForm = document.querySelector("#rsvp-lookup-form");
  const detailsForm = document.querySelector("#rsvp-details-form");
  const confirmation = document.querySelector("#rsvp-confirmation");

  if (
    !(lookupForm instanceof HTMLFormElement) ||
    !(detailsForm instanceof HTMLFormElement) ||
    !(confirmation instanceof HTMLElement)
  ) {
    return;
  }

  const nameInput = document.querySelector("#rsvp-name");
  const emailInput = document.querySelector("#rsvp-email");
  const phoneInput = document.querySelector("#rsvp-phone");
  const lookupButton = document.querySelector("#lookup-submit");
  const lookupError = document.querySelector("#lookup-error");

  const guestGreeting = document.querySelector("#guest-greeting");
  const guestPartySummary = document.querySelector("#guest-party-summary");
  const existingRsvpNote = document.querySelector("#existing-rsvp-note");
  const plusOneSection = document.querySelector("#plus-one-section");
  const plusOneNamesLabel = document.querySelector("#plus-one-names-label");
  const plusOneNamesValue = document.querySelector("#plus-one-names-value");
  const allAttendingLegend = document.querySelector("#all-attending-legend");
  const allAttendingYesLabel = document.querySelector("#all-attending-yes-label");
  const submitError = document.querySelector("#submit-error");
  const submitButton = document.querySelector("#rsvp-submit");
  const changeGuestButton = document.querySelector("#rsvp-change-guest");

  const confirmationEyebrow = document.querySelector("#confirmation-eyebrow");
  const confirmationTitle = document.querySelector("#confirmation-title");
  const confirmationSummary = document.querySelector("#confirmation-summary");
  const editAgainButton = document.querySelector("#rsvp-edit-again");

  let matchedGuest = null;

  function showError(element, message) {
    if (!element) return;
    element.textContent = message;
    element.hidden = !message;
  }

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  function isValidPhone(phone) {
    return phone.replace(/\D/g, "").length >= 7;
  }

  function normalizeForCompare(value) {
    return String(value || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function getPlusOneNames(guest) {
    const primaryKey = normalizeForCompare(guest.guestName);
    return (guest.partyMembers || []).filter(
      (member) => normalizeForCompare(member) !== primaryKey,
    );
  }

  function buildAttendeeNames(guest, attending, allAttending) {
    if (!attending) return [];
    if (guest.maxGuests <= 1 || !allAttending) {
      return [guest.guestName];
    }

    const plusOnes = getPlusOneNames(guest);
    const names = [guest.guestName, ...plusOnes];
    while (names.length < guest.maxGuests) {
      names.push(guest.maxGuests === 2 ? "Plus-one" : `Guest ${names.length + 1}`);
    }
    return names.slice(0, guest.maxGuests);
  }

  function getRadioValue(name) {
    const checked = detailsForm.querySelector(`input[name="${name}"]:checked`);
    return checked instanceof HTMLInputElement ? checked.value : "";
  }

  function setRadioValue(name, value) {
    const radios = detailsForm.querySelectorAll(`input[name="${name}"]`);
    radios.forEach((radio) => {
      if (radio instanceof HTMLInputElement) {
        radio.checked = radio.value === value;
      }
    });
  }

  function syncPlusOneVisibility() {
    if (!matchedGuest || !plusOneSection) return;

    const attending = getRadioValue("attending");
    if (attending !== "yes" || matchedGuest.maxGuests <= 1) {
      plusOneSection.hidden = true;
      return;
    }

    plusOneSection.hidden = false;
    const plusOnes = getPlusOneNames(matchedGuest);
    const extraSeats = matchedGuest.maxGuests - 1;

    if (plusOnes.length > 0) {
      if (plusOneNamesLabel) {
        plusOneNamesLabel.textContent =
          plusOnes.length === 1 ? "Plus-one on your invitation" : "Plus-ones on your invitation";
      }
      if (plusOneNamesValue) {
        plusOneNamesValue.textContent = plusOnes.join(", ");
      }
      if (allAttendingLegend) {
        allAttendingLegend.textContent =
          plusOnes.length === 1
            ? `Will ${plusOnes[0]} be attending with you?`
            : "Will all of your plus-ones be attending with you?";
      }
      if (allAttendingYesLabel) {
        allAttendingYesLabel.textContent =
          plusOnes.length === 1 ? "Yes, they will attend" : "Yes, all will attend";
      }
    } else {
      if (plusOneNamesLabel) {
        plusOneNamesLabel.textContent = "Plus-one seats on your invitation";
      }
      if (plusOneNamesValue) {
        plusOneNamesValue.textContent =
          extraSeats === 1 ? "1 additional guest" : `${extraSeats} additional guests`;
      }
      if (allAttendingLegend) {
        allAttendingLegend.textContent =
          extraSeats === 1
            ? "Will your plus-one be attending with you?"
            : "Will all of your plus-ones be attending with you?";
      }
      if (allAttendingYesLabel) {
        allAttendingYesLabel.textContent =
          extraSeats === 1 ? "Yes, they will attend" : "Yes, all will attend";
      }
    }
  }

  function openDetailsForGuest(guest) {
    matchedGuest = guest;
    if (nameInput instanceof HTMLInputElement) nameInput.readOnly = true;
    if (lookupButton instanceof HTMLButtonElement) lookupButton.hidden = true;

    if (guestGreeting) {
      guestGreeting.textContent = `Welcome, ${guest.guestName}`;
    }

    const plusOnes = getPlusOneNames(guest);
    if (guestPartySummary) {
      if (plusOnes.length > 0) {
        guestPartySummary.textContent = `Party size: ${guest.maxGuests} (with ${plusOnes.join(", ")})`;
      } else if (guest.maxGuests > 1) {
        guestPartySummary.textContent = `Your invitation includes up to ${guest.maxGuests} guests.`;
      } else {
        guestPartySummary.textContent = "Your invitation reserves 1 seat.";
      }
    }

    const existing = guest.existingRsvp;
    if (existingRsvpNote) {
      existingRsvpNote.hidden = !existing;
    }
    if (submitButton instanceof HTMLButtonElement) {
      submitButton.textContent = existing ? "Update RSVP" : "Save RSVP";
    }

    setRadioValue("attending", existing ? (existing.attending ? "yes" : "no") : "");
    setRadioValue(
      "allAttending",
      existing && existing.attending && guest.maxGuests > 1
        ? (existing.allAttending ? "yes" : "no")
        : "",
    );

    syncPlusOneVisibility();

    showError(lookupError, "");
    showError(submitError, "");
    confirmation.hidden = true;
    lookupForm.hidden = false;
    detailsForm.hidden = false;
  }

  lookupForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (
      !(nameInput instanceof HTMLInputElement) ||
      !(emailInput instanceof HTMLInputElement) ||
      !(phoneInput instanceof HTMLInputElement) ||
      !(lookupButton instanceof HTMLButtonElement)
    ) {
      return;
    }

    const name = nameInput.value.trim();
    const email = emailInput.value.trim();
    const phone = phoneInput.value.trim();

    if (!name) {
      showError(lookupError, "Please enter your full name.");
      nameInput.focus();
      return;
    }
    if (!isValidEmail(email)) {
      showError(lookupError, "Please enter a valid email address.");
      emailInput.focus();
      return;
    }
    if (!isValidPhone(phone)) {
      showError(lookupError, "Please enter a valid phone number.");
      phoneInput.focus();
      return;
    }

    showError(lookupError, "");
    lookupButton.disabled = true;
    const originalLabel = lookupButton.textContent;
    lookupButton.textContent = "Checking guest list…";

    try {
      const response = await fetch("/api/rsvp/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, phone }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok || data.ok === false) {
        showError(lookupError, data.error || "Unable to look up your invitation right now.");
        return;
      }

      if (!data.found || !data.guest) {
        showError(
          lookupError,
          "We couldn't find that name on our guest list. Please check the spelling or reach out to Robenson or Merline.",
        );
        return;
      }

      openDetailsForGuest(data.guest);
    } catch {
      showError(lookupError, "Network error while checking your invitation. Please try again.");
    } finally {
      lookupButton.disabled = false;
      lookupButton.textContent = originalLabel;
    }
  });

  detailsForm.addEventListener("change", (event) => {
    const target = event.target;
    if (
      target instanceof HTMLInputElement &&
      (target.name === "attending" || target.name === "allAttending")
    ) {
      syncPlusOneVisibility();
    }
  });

  detailsForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (
      !matchedGuest ||
      !(nameInput instanceof HTMLInputElement) ||
      !(emailInput instanceof HTMLInputElement) ||
      !(phoneInput instanceof HTMLInputElement) ||
      !(submitButton instanceof HTMLButtonElement)
    ) {
      return;
    }

    const email = emailInput.value.trim();
    const phone = phoneInput.value.trim();
    if (!isValidEmail(email)) {
      showError(submitError, "Please enter a valid email address above.");
      emailInput.focus();
      return;
    }
    if (!isValidPhone(phone)) {
      showError(submitError, "Please enter a valid phone number above.");
      phoneInput.focus();
      return;
    }

    const attendingValue = getRadioValue("attending");
    if (!attendingValue) {
      showError(submitError, "Please select whether you will be joining us.");
      return;
    }

    const attending = attendingValue === "yes";
    let allAttending = attending;

    if (attending && matchedGuest.maxGuests > 1) {
      const allValue = getRadioValue("allAttending");
      if (!allValue) {
        showError(submitError, "Please let us know whether your plus-one(s) will attend.");
        return;
      }
      allAttending = allValue === "yes";
    }

    const attendeeNames = buildAttendeeNames(matchedGuest, attending, allAttending);

    showError(submitError, "");
    submitButton.disabled = true;
    const originalLabel = submitButton.textContent;
    submitButton.textContent = "Saving…";

    try {
      const response = await fetch("/api/rsvp/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guestKey: matchedGuest.key,
          submittedName: nameInput.value.trim(),
          email,
          phone,
          attending,
          allAttending,
          attendeeNames,
          notes: "",
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.ok) {
        showError(submitError, data.error || "Unable to save your RSVP right now.");
        return;
      }

      matchedGuest.existingRsvp = {
        submittedName: nameInput.value.trim(),
        email,
        phone,
        attending,
        allAttending,
        attendeeCount: attendeeNames.length,
        attendeeNames,
        notes: "",
      };

      if (confirmationEyebrow) {
        confirmationEyebrow.textContent = data.updated ? "RSVP updated" : "RSVP saved";
      }
      if (confirmationTitle) {
        confirmationTitle.textContent = attending
          ? `We can't wait to celebrate with you, ${matchedGuest.guestName}!`
          : `Thank you for letting us know, ${matchedGuest.guestName}.`;
      }
      if (confirmationSummary) {
        confirmationSummary.textContent = attending
          ? `Recorded ${attendeeNames.length} attending guest${attendeeNames.length === 1 ? "" : "s"} (${attendeeNames.join(", ")}). Confirmation details are on file for ${email}.`
          : "We have recorded that your party is unable to attend and will miss celebrating with you.";
      }

      lookupForm.hidden = true;
      detailsForm.hidden = true;
      confirmation.hidden = false;
    } catch {
      showError(submitError, "Network error while saving your RSVP. Please try again.");
    } finally {
      submitButton.disabled = false;
      submitButton.textContent = originalLabel;
    }
  });

  if (changeGuestButton instanceof HTMLButtonElement) {
    changeGuestButton.addEventListener("click", () => {
      matchedGuest = null;
      if (nameInput instanceof HTMLInputElement) {
        nameInput.readOnly = false;
        nameInput.focus();
      }
      if (lookupButton instanceof HTMLButtonElement) {
        lookupButton.hidden = false;
      }
      detailsForm.hidden = true;
      confirmation.hidden = true;
      showError(lookupError, "");
      showError(submitError, "");
    });
  }

  if (editAgainButton instanceof HTMLButtonElement) {
    editAgainButton.addEventListener("click", () => {
      if (matchedGuest) {
        openDetailsForGuest(matchedGuest);
      }
    });
  }
}
