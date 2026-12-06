// FlousPay v12.0 — ui/onboarding.js
// Simplified 4-step first-run onboarding wizard (Language, Currency, Budget Mode, Monthly Income).
import { CURRENCIES, BUDGET_MODES } from "../constants.js";
import { updateSettings, setBudgetMode, setLegacyIncome } from "../finance.js";
import { kvGet, kvSet } from "../store.js";
import { SUPPORTED_LANGS, getLang, setLang, t, curLabel, esc } from "./i18n.js";

const $ = (id) => document.getElementById(id);

export async function maybeRunOnboarding({ L, onComplete }) {
  const ui = (await kvGet("ui", {})) || {};
  const hasData = L.tx.length || L.debts.length || L.lent.length || L.goals.length || L.fixed.length || L.legacyIncome > 0;
  if (ui.ob || hasData) {
    if (!ui.ob && hasData) await kvSet("ui", { ...ui, ob: 1 });
    return false;
  }

  const ob = $("ob");
  if (!ob) return false;
  let step = 0;
  let chosenCur = L.main || "MAD";
  let chosenMode = L.cfg?.mode === BUDGET_MODES.envelope ? BUDGET_MODES.envelope : BUDGET_MODES.split;

  const draw = () => {
    let title = "";
    let body = "";
    if (step === 0) {
      title = `${esc(t("obT"))}<br>${esc(t("obQ0"))}`;
      const cur = getLang();
      body = `<div class="lb">${SUPPORTED_LANGS.map((l) => `<button type="button" data-olg="${l.code}" class="${l.code === cur ? "on" : ""}">${esc(l.name)}</button>`).join("")}</div>`;
    } else if (step === 1) {
      title = esc(t("obQ1"));
      body = `<select id="obCur">${CURRENCIES.map((c) => `<option value="${c.code}"${c.code === chosenCur ? " selected" : ""}>${c.code} (${esc(c.symbol)})</option>`).join("")}</select>`;
    } else if (step === 2) {
      title = esc(t("obModeQ"));
      body = `
        <div class="ob-choices">
          <button type="button" class="ob-choice${chosenMode === BUDGET_MODES.split ? " on" : ""}" data-obmode="${BUDGET_MODES.split}">
            <b>${esc(t("modeSplit"))}</b>
            <span>${esc(t("obSplitDesc"))}</span>
          </button>
          <button type="button" class="ob-choice${chosenMode === BUDGET_MODES.envelope ? " on" : ""}" data-obmode="${BUDGET_MODES.envelope}">
            <b>${esc(t("modeEnv"))}</b>
            <span>${esc(t("obEnvDesc"))}</span>
          </button>
        </div>
        <div class="mu">${esc(t("obTip"))}</div>
      `;
    } else {
      title = esc(t("obQ3"));
      body = `
        <input id="obInc" type="number" min="0" step="1" inputmode="decimal" placeholder="0" value="${L.legacyIncome || ""}">
        <div class="mu">${esc(curLabel(chosenCur))}</div>
      `;
    }

    ob.innerHTML = `
      <img src="icon-192.png" width="64" height="64" alt="" style="border-radius:16px">
      <h2>${title}</h2>
      ${body}
      <div class="dots">${[0, 1, 2, 3].map((i) => `<i class="${i <= step ? "on" : ""}"></i>`).join("")}</div>
      <div class="mi">
        <button type="button" class="btn" data-onx="1">${esc(t(step === 3 ? "obS" : "obN"))}</button>
        <button type="button" class="btn g" data-osk="1">${esc(t("obK"))}</button>
      </div>
    `;
    ob.hidden = false;
  };

  const finish = async () => {
    const nextUi = (await kvGet("ui", {})) || {};
    await kvSet("ui", { ...nextUi, ob: 1 });
    ob.hidden = true;
    await onComplete();
  };

  ob.onclick = async (e) => {
    const olg = e.target.closest("[data-olg]");
    if (olg) {
      await setLang(olg.dataset.olg);
      draw();
      return;
    }
    const modeBtn = e.target.closest("[data-obmode]");
    if (modeBtn) {
      chosenMode = modeBtn.dataset.obmode === BUDGET_MODES.envelope ? BUDGET_MODES.envelope : BUDGET_MODES.split;
      draw();
      return;
    }
    if (e.target.closest("[data-onx]")) {
      if (step === 1) {
        chosenCur = $("obCur")?.value || "MAD";
        await updateSettings({ cur: chosenCur });
      }
      if (step === 2) {
        await setBudgetMode(chosenMode);
      }
      if (step === 3) {
        const inc = +($("obInc")?.value || 0);
        if (inc > 0) await setLegacyIncome(inc);
        await finish();
        return;
      }
      step++;
      draw();
      return;
    }
    if (e.target.closest("[data-osk]")) {
      await finish();
    }
  };

  draw();
  return true;
}
