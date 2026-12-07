"use client";

import { useRouter } from "next/navigation";
import PasswordForm from "@/components/PasswordForm";

export default function ResetPasswordClient() {
  const router = useRouter();
  return (
    <PasswordForm
      submitLabel="Simpan & masuk"
      onDone={() => {
        setTimeout(() => {
          router.replace("/feed");
          router.refresh();
        }, 900);
      }}
    />
  );
}
