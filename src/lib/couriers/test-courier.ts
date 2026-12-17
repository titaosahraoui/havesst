import { env } from "./http";
import { CourierError, type Courier } from "./types";

// Fake courier for automated tests and demos. Enabled only with COURIER_TEST_MODE=true.
// Never calls the network. A commune named "Nowhere" is refused, to test error handling.
export const testCourier: Courier = {
  id: "test",
  label: "Test courier",
  configured: () => env("COURIER_TEST_MODE") === "true",
  needsDesk: () => true,
  async createShipment(s) {
    if (s.communeName.trim().toLowerCase() === "nowhere") throw new CourierError(`Test courier: commune "${s.communeName}" is not served.`);
    if (s.deliveryType === "desk" && !s.deskId) throw new CourierError("Choose a desk first.");
    return { tracking: `TEST-${s.reference}`, labelUrl: null };
  },
  async getStatus() {
    return { status: "In transit (test)", at: new Date().toISOString(), location: "Test hub" };
  },
  async listDesks(wilayaCode) {
    return [{ id: `${wilayaCode}A`, name: `Test desk ${wilayaCode}A`, address: "Test street" }];
  },
  async getLabel() {
    return null;
  },
  async cancel() {
    return true;
  },
};
