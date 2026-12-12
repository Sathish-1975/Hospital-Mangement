import { chromium } from "playwright";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  args: ["--no-sandbox"],
});
const p = await browser.newPage({ viewport: { width: 1440, height: 960 } });
p.on("pageerror", (e) => console.log(e.message));
p.setDefaultTimeout(3500);
await p.goto("http://localhost:3000");
await p.screenshot({ path: "login.png" });
await p.getByText("Sign in", { exact: true }).click();
await p.waitForSelector(".board");
await p.waitForTimeout(1200);
await p.screenshot({ path: "dash.png" });
for (const width of [1440, 820, 390]) {
  await p.setViewportSize({ width, height: 900 });
  for (const k of [
    "dashboard",
    "patients",
    "appointments",
    "doctors",
    "admissions",
    "beds",
    "rooms",
    "medical-records",
    "pharmacy",
    "billing",
    "departments",
    "adbms-lab",
    "settings",
  ]) {
    await p.goto("http://localhost:3000/" + k);
    await p.waitForSelector("article");
    if (await p.evaluate(() => document.body.scrollWidth > innerWidth))
      throw Error(k + " overflow at " + width);
    if (k === "adbms-lab") {
      await p.getByText("Run demo").click();
      await p.waitForSelector("h3");
    }
  }
  await p.getByLabel("Switch theme").last().click();
}
for (const role of ["Doctor", "Receptionist"]) {
  await p.goto("http://localhost:3000/settings");
  await p.getByText("Logout").click();
  await p.getByText(role, { exact: true }).click();
  await p.getByText("Sign in", { exact: true }).click();
  await p.waitForSelector(".board");
  await p.getByLabel("Menu", { exact: true }).click();
  if (await p.locator("aside").getByText("ADBMS Lab").count())
    throw Error("Role navigation error");
}
await browser.close();
