import { useNavigate } from "react-router";
import { useTranslations } from "use-intl";

import { peopleApi } from "@/api/endpoints";
import { SelectField, TextField } from "@/components/form/fields";
import { Form, SubmitButton } from "@/components/form/Form";
import {
  ROLES,
  changeRoleSchema,
  createPersonSchema,
  personDetailsSchema,
} from "@/schemas/people";

/** person: { firstName, lastName, email, phone, dateOfBirth ("YYYY-MM-DD"), emergencyContact } */
function PersonFields({ person }) {
  const t = useTranslations("Admin.people");
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          name="firstName"
          label={t("firstName")}
          defaultValue={person?.firstName}
          required
        />
        <TextField
          name="lastName"
          label={t("lastName")}
          defaultValue={person?.lastName}
          required
        />
      </div>
      <TextField
        name="email"
        type="email"
        label={t("email")}
        defaultValue={person?.email}
        required
      />
      <TextField
        name="phone"
        type="tel"
        label={t("phone")}
        defaultValue={person?.phone ?? ""}
      />
      <TextField
        name="dateOfBirth"
        type="date"
        label={t("dateOfBirth")}
        defaultValue={person?.dateOfBirth ?? ""}
      />
      <TextField
        name="emergencyContact"
        label={t("emergencyContact")}
        hint={t("emergencyContactHint")}
        defaultValue={person?.emergencyContact ?? ""}
      />
    </>
  );
}

function useRoleOptions() {
  const tRole = useTranslations("Roles");
  return ROLES.map((role) => ({ value: role, label: tRole(role) }));
}

/** Creates an active account; the API emails the person a link to choose a password. */
export function CreatePersonForm() {
  const t = useTranslations("Admin.people");
  const tCommon = useTranslations("Common");
  const navigate = useNavigate();
  const roleOptions = useRoleOptions();

  async function handleCreate(values) {
    const { id } = await peopleApi.create(values);
    navigate(`/admin/people/${id}?created=1`);
  }

  return (
    <Form action={handleCreate} schema={createPersonSchema}>
      <PersonFields />
      <SelectField
        name="role"
        label={t("role")}
        options={roleOptions}
        placeholder={tCommon("choose")}
        defaultValue="MEMBER"
        required
      />
      <SubmitButton>{t("create")}</SubmitButton>
    </Form>
  );
}

export function EditPersonForm({ person, onSaved }) {
  const tCommon = useTranslations("Common");

  async function handleSave(values) {
    await peopleApi.update(person.id, values);
    onSaved();
    return tCommon("saved");
  }

  return (
    <Form action={handleSave} schema={personDetailsSchema}>
      <PersonFields person={person} />
      <SubmitButton>{tCommon("save")}</SubmitButton>
    </Form>
  );
}

export function ChangeRoleForm({ person, onSaved }) {
  const t = useTranslations("Admin.people");
  const roleOptions = useRoleOptions();

  async function handleChange({ role }) {
    await peopleApi.changeRole(person.id, role);
    onSaved();
    return t("roleChanged");
  }

  return (
    <Form action={handleChange} schema={changeRoleSchema}>
      <SelectField
        name="role"
        label={t("role")}
        options={roleOptions}
        defaultValue={person.role}
      />
      <SubmitButton variant="secondary">{t("changeRole")}</SubmitButton>
    </Form>
  );
}
