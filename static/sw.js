self.addEventListener("push", (e) =>
  e.waitUntil(
    self.registration.showNotification("Papučka Taxi", {
      body: e.data.json().text,
      icon: "/static/icon.svg",
    }),
  ),
);
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(clients.openWindow("/"));
});
