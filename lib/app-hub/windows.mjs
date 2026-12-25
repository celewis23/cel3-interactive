import { HubError, integer, fingerprint } from './core.mjs';

export function assertWindowsValidation(report, expected) {
  if (report.platform !== 'windows' || report.installerFormat !== 'msi' || report.publisherProtection !== 'hub_manifest' || report.payloadVerified !== true || report.buildConfiguration !== 'Release') throw new HubError('A validated Windows release MSI is required');
  if (report.packageName !== expected.package_name || String(report.versionCode) !== String(expected.version_code) || report.versionName !== expected.version_name) throw new HubError('Windows application identity/version mismatch');
  if (integer(report.sizeBytes, 'installer size', 1, 536870912) !== Number(expected.size_bytes) || !/^[a-f0-9]{64}$/.test(report.sha256)) throw new HubError('Windows installer size or checksum mismatch');
  if (!Array.isArray(report.architectures) || report.architectures.length !== 1 || report.architectures[0] !== 'x64') throw new HubError('This Windows release must contain an x64 application');
  integer(report.minimumWindowsBuild, 'minimum Windows build', 10240, 1000000);
  if (report.authenticodeStatus === 'valid') {
    const signer = fingerprint(report.signingCertificateSha256);
    if (report.signatureVerified !== true || (expected.signers.length && !expected.signers.includes(signer))) throw new HubError('Untrusted Windows signing certificate');
  } else if (report.authenticodeStatus !== 'unsigned' || report.signatureVerified !== false || report.signingCertificateSha256 != null || expected.signers.length) throw new HubError('Windows signature policy mismatch');
  if (!/^[{]?[a-fA-F0-9-]{36}[}]?$/.test(report.upgradeCode ?? '')) throw new HubError('Windows upgrade identity is required');
  return report;
}

export const isOwnerApplication = slug => slug === 'cel3-console' || slug === 'cel3-console-windows';
export const installerMime = platform => platform === 'windows' ? 'application/x-msi' : 'application/vnd.android.package-archive';
