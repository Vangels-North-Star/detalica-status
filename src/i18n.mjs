/**
 * Every word the page and the automatic incidents use. Macedonian is the
 * page's first language; Albanian is carried for the apps, which show the
 * automatic incident text in the language the person uses.
 */

export const PAGE_LANGUAGES = ["mk", "en"];
export const TEXT_LANGUAGES = ["mk", "en", "al"];

export const AUTO_INCIDENT = {
  title: {
    mk: (service) => `${service} не одговара`,
    en: (service) => `${service} is not responding`,
    al: (service) => `${service} nuk përgjigjet`,
  },
  message: {
    mk: "Известени сме и работиме на тоа. Апликацијата продолжува да работи офлајн каде што може.",
    en: "We have been alerted and are working on it. The apps keep working offline where they can.",
    al: "Jemi njoftuar dhe po punojmë për këtë. Aplikacionet vazhdojnë të punojnë offline aty ku munden.",
  },
};

export const PAGE = {
  mk: {
    title: "Detalica — состојба на системот",
    heading: "Состојба на системот",
    services: "Услуги",
    overall: {
      operational: "Сите системи работат",
      degraded: "Некои системи работат побавно или со прекини",
      down: "Дел од системите не работат",
      maintenance: "Се одржува",
      unknown: "Состојбата сè уште не е проверена",
    },
    service: { up: "Работи", degraded: "Бавно", down: "Не работи", unknown: "Непознато" },
    uptime: (value) => (value === null ? "нема податоци" : `${value.toFixed(2)}% достапност во 90 дена`),
    openIncidents: "Тековни проблеми",
    pastIncidents: "Претходни проблеми (14 дена)",
    noPastIncidents: "Немаше проблеми во последните 14 дена.",
    started: "Почна",
    resolved: "Решено",
    ongoing: "Во тек",
    daysAgo: "пред 90 дена",
    today: "денес",
    updated: "Последна проверка",
    zone: "по македонско време",
    about:
      "Оваа страница се проверува на секои 5 минути од надвор од серверите на Detalica, па работи и кога тие не работат.",
    switchTo: "English",
    severity: { degraded: "Пречки", down: "Прекин", maintenance: "Одржување" },
  },
  en: {
    title: "Detalica — system status",
    heading: "System status",
    services: "Services",
    overall: {
      operational: "All systems operational",
      degraded: "Some systems are slow or interrupted",
      down: "Some systems are down",
      maintenance: "Under maintenance",
      unknown: "Not checked yet",
    },
    service: { up: "Operational", degraded: "Slow", down: "Down", unknown: "Unknown" },
    uptime: (value) => (value === null ? "no data" : `${value.toFixed(2)}% uptime over 90 days`),
    openIncidents: "Current problems",
    pastIncidents: "Past problems (14 days)",
    noPastIncidents: "No problems in the last 14 days.",
    started: "Started",
    resolved: "Resolved",
    ongoing: "Ongoing",
    daysAgo: "90 days ago",
    today: "today",
    updated: "Last checked",
    zone: "Skopje time",
    about:
      "This page is checked every 5 minutes from outside Detalica's servers, so it works even when they do not.",
    switchTo: "Македонски",
    severity: { degraded: "Disruption", down: "Outage", maintenance: "Maintenance" },
  },
};
