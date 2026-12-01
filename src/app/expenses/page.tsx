import { redirect } from "next/navigation";

export default function LegacyExpensesRedirectPage() {
  redirect("/indirect-expenses");
}
