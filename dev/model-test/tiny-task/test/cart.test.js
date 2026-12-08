import { test } from "node:test";
import assert from "node:assert/strict";
import { subtotal, totalWithTax } from "../src/cart.js";
const items = [{ price: 10, qty: 2 }, { price: 5, qty: 1 }];
test("subtotal adds every item", () => assert.equal(subtotal(items), 25));
test("total with the TEN code and 20% tax", () => assert.equal(totalWithTax(items, "TEN", 0.2), 27));
