import * as net from "net";

export function isDisallowedPrinterHost(host: string): boolean {
  const h = host.trim().toLowerCase();
  return (
    h === "localhost" ||
    h === "::1" ||
    h.startsWith("127.") ||
    h.startsWith("169.254.") ||
    h === "0.0.0.0"
  );
}

export async function sendRawToPrinter(
  printerIp: string,
  printerPort: number,
  data: Uint8Array | number[],
): Promise<void> {
  if (!printerIp || isDisallowedPrinterHost(printerIp)) {
    throw new Error("Printer not configured or invalid host");
  }
  if (!Number.isInteger(printerPort) || printerPort < 1 || printerPort > 65535) {
    throw new Error("Invalid printer port");
  }

  await new Promise<void>((resolve, reject) => {
    const client = new net.Socket();
    const timeout = setTimeout(() => {
      client.destroy();
      reject(new Error("Printer connection timeout"));
    }, 5000);

    client.connect(printerPort, printerIp, () => {
      client.write(data instanceof Uint8Array ? data : new Uint8Array(data), () => {
        clearTimeout(timeout);
        client.destroy();
        resolve();
      });
    });

    client.on("error", (err) => {
      clearTimeout(timeout);
      reject(err);
    });
  });
}
