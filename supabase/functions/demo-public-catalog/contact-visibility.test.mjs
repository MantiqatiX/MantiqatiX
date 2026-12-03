import assert from "node:assert/strict";
import test from "node:test";
import { getExplicitPublicContact } from "./contact-visibility.mjs";

const privateProfile = {
  phone: "+20 100 000 0000",
  whatsapp_number: "201000000000",
  whatsapp_url: "https://wa.me/201000000000",
  address: "Private business address",
  additional_contact_phones: ["+20 111 111 1111"],
  google_maps_url: "https://maps.google.com/?q=example",
};

const privateBranch = {
  phone: "+20 122 222 2222",
  address: "Private branch address",
};

test("contact stays hidden when no owner consent is recorded", () => {
  assert.deepEqual(getExplicitPublicContact(privateProfile, privateBranch), {
    phoneDisplay: "",
    whatsappNumber: "",
    whatsappUrl: "",
    address: "",
    additionalContactPhones: [],
    googleMapsUrl: "",
  });
});

test("a UI opt-in without its server audit proof does not disclose contact", () => {
  assert.equal(
    getExplicitPublicContact(
      { ...privateProfile, public_contact_enabled: true },
      privateBranch,
    ).phoneDisplay,
    "",
  );
});

test("an audit marker without an owner opt-in does not disclose contact", () => {
  assert.equal(
    getExplicitPublicContact(
      { ...privateProfile, public_contact_consent_audit_verified: true },
      privateBranch,
    ).address,
    "",
  );
});

test("contact is disclosed only when both independent consent flags are true", () => {
  const contact = getExplicitPublicContact(
    {
      ...privateProfile,
      public_contact_enabled: true,
      public_contact_consent_audit_verified: true,
    },
    privateBranch,
  );
  assert.equal(contact.phoneDisplay, privateBranch.phone);
  assert.equal(contact.whatsappNumber, "201222222222");
  assert.equal(contact.whatsappUrl, "https://wa.me/201222222222");
  assert.equal(contact.address, privateBranch.address);
  assert.deepEqual(contact.additionalContactPhones, privateProfile.additional_contact_phones);
  assert.equal(contact.googleMapsUrl, privateProfile.google_maps_url);
});

test("catalog publication settings alone are not treated as contact consent", () => {
  const contact = getExplicitPublicContact(
    { ...privateProfile, catalog_public_enabled: true },
    privateBranch,
  );
  assert.equal(contact.phoneDisplay, "");
  assert.equal(contact.whatsappUrl, "");
  assert.equal(contact.address, "");
});
