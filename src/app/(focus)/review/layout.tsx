import { ToastViewport } from "@/shared/ui/toast-viewport";

export default function ReviewLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <>
      {children}
      <ToastViewport />
    </>
  );
}
