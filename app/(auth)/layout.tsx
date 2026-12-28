import React from "react";

const AuthLayout = ({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) => {
  return (
    <div className="atelio-canvas atelio-grid mt-16 flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-12">
      {children}
    </div>
  );
};

export default AuthLayout;
