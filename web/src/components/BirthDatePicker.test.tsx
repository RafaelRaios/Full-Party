import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, expect, test } from "vitest";
import i18n from "../i18n";
import { BirthDatePicker } from "./BirthDatePicker";

beforeEach(() => {
  void i18n.changeLanguage("pt-BR");
});

function Harness() {
  const [value, setValue] = useState("");
  return (
    <>
      <BirthDatePicker
        id="birthDate"
        label="Data de nascimento"
        value={value}
        onChange={setValue}
        min="1906-12-14"
        max="2008-12-14"
      />
      <output data-testid="value">{value}</output>
    </>
  );
}

test("years start at the youngest allowed age and no later year is offered", () => {
  render(<Harness />);
  const years = within(screen.getByLabelText("Ano")).getAllByRole("option");
  expect(years[1]).toHaveTextContent("2008");
  expect(years.at(-1)).toHaveTextContent("1906");
  expect(screen.queryByRole("option", { name: "2009" })).not.toBeInTheDocument();
});

test("emits a date only once day, month and year are chosen", async () => {
  const user = userEvent.setup();
  render(<Harness />);
  await user.selectOptions(screen.getByLabelText("Dia"), "20");
  await user.selectOptions(screen.getByLabelText("Mês"), "05");
  expect(screen.getByTestId("value")).toHaveTextContent("");
  await user.selectOptions(screen.getByLabelText("Ano"), "1998");
  expect(screen.getByTestId("value")).toHaveTextContent("1998-05-20");
});

test("days follow the month, and an impossible day is cleared", async () => {
  const user = userEvent.setup();
  render(<Harness />);
  await user.selectOptions(screen.getByLabelText("Dia"), "31");
  await user.selectOptions(screen.getByLabelText("Ano"), "2001");
  await user.selectOptions(screen.getByLabelText("Mês"), "02");
  expect(within(screen.getByLabelText("Dia")).getAllByRole("option")).toHaveLength(29);
  expect(screen.getByLabelText("Dia")).toHaveValue("");
  expect(screen.getByTestId("value")).toHaveTextContent("");
});
