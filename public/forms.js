// A control named "id" shadows HTMLFormElement.id through named access.
// Read the attribute itself so submitted campaign, lead and creative IDs cannot
// accidentally replace the form's routing identifier.
export function formActionId(form) {
  return typeof form?.getAttribute === 'function' ? form.getAttribute('id') : null;
}
