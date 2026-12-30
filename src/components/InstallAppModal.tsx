import React, { useState } from 'react';
import {
  X,
  Download,
  Monitor,
  Smartphone,
  ExternalLink,
  Copy,
  Check,
  Sparkles,
  Layers,
  ShieldCheck,
  Laptop,
  AlertTriangle,
  FileCode,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface InstallAppModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const InstallAppModal: React.FC<InstallAppModalProps> = ({ isOpen, onClose }) => {
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const [activeTab, setActiveTab] = useState<'instant' | 'exe' | 'apk'>('instant');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);
  const [downloadedShortcut, setDownloadedShortcut] = useState(false);

  if (!isOpen) return null;

  const currentUrl =
    typeof window !== 'undefined'
      ? window.location.origin
      : 'https://ais-pre-ecigpzyn7xrwft55djkffi-679901584612.asia-east1.run.app';

  const pwabuilderUrl = `https://www.pwabuilder.com/?site=${encodeURIComponent(currentUrl)}`;

  const handleCopyLink = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(currentUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const handleCopyCommand = (cmd: string, id: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(cmd);
      setCopiedCmd(id);
      setTimeout(() => setCopiedCmd(null), 2000);
    }
  };

  // 1-Click Desktop Shortcut File (.url for Windows Desktop)
  const handleDownloadDesktopShortcut = () => {
    const urlContent = `[InternetShortcut]\r\nURL=${currentUrl}\r\nIconIndex=0\r\n`;
    const blob = new Blob([urlContent], { type: 'application/octet-stream' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'ChessLegacy.url';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(link.href);
    setDownloadedShortcut(true);
    setTimeout(() => setDownloadedShortcut(false), 3000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl max-h-[92vh] flex flex-col rounded-2xl bg-[#161311] border border-[#d4a853]/30 shadow-2xl overflow-hidden text-[#e6ded5]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08] bg-[#1c1815]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#d4a853] to-[#975a16] p-0.5 shadow-md flex items-center justify-center">
              <div className="w-full h-full rounded-[10px] bg-[#1a1613] flex items-center justify-center">
                <Download className="w-5 h-5 text-[#f6e05e]" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-[#f6f2eb] font-serif tracking-wide">
                  Cài Đặt & Đưa Ra Màn Hình
                </h3>
                {isInstalled && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    <Check className="w-3 h-3" /> Đã cài đặt
                  </span>
                )}
              </div>
              <p className="text-xs text-[#a8a096]">
                Đưa icon game ra màn hình Desktop (PC) như file .exe hoặc màn hình chính (Android) như file .apk
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#a8a096] hover:text-white hover:bg-white/[0.06] transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab switcher */}
        <div className="flex border-b border-white/[0.08] bg-[#14110f] px-4 pt-2 gap-2 overflow-x-auto text-xs font-medium">
          <button
            onClick={() => setActiveTab('instant')}
            className={`flex items-center gap-1.5 px-3.5 py-2.5 rounded-t-lg transition border-b-2 font-medium ${
              activeTab === 'instant'
                ? 'border-[#d4a853] text-[#f6e05e] bg-[#1c1815]'
                : 'border-transparent text-[#9a9187] hover:text-[#e6ded5]'
            }`}
          >
            <Sparkles className="w-4 h-4 text-[#d4a853]" />
            Cài Đặt Trực Tiếp (Không Lỗi · Khuyên Dùng)
          </button>
          <button
            onClick={() => setActiveTab('exe')}
            className={`flex items-center gap-1.5 px-3.5 py-2.5 rounded-t-lg transition border-b-2 font-medium ${
              activeTab === 'exe'
                ? 'border-[#d4a853] text-[#f6e05e] bg-[#1c1815]'
                : 'border-transparent text-[#9a9187] hover:text-[#e6ded5]'
            }`}
          >
            <Laptop className="w-4 h-4 text-[#60a5fa]" />
            Xuất File .EXE (Windows PC)
          </button>
          <button
            onClick={() => setActiveTab('apk')}
            className={`flex items-center gap-1.5 px-3.5 py-2.5 rounded-t-lg transition border-b-2 font-medium ${
              activeTab === 'apk'
                ? 'border-[#d4a853] text-[#f6e05e] bg-[#1c1815]'
                : 'border-transparent text-[#9a9187] hover:text-[#e6ded5]'
            }`}
          >
            <Smartphone className="w-4 h-4 text-[#4ade80]" />
            Xuất File .APK (Android)
          </button>
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs leading-relaxed">
          {/* TAB 1: INSTANT INSTALL (RECOMMENDED - FOOLPROOF) */}
          {activeTab === 'instant' && (
            <div className="space-y-4">
              {/* Highlight Action Card */}
              <div className="p-4 rounded-xl bg-gradient-to-br from-[#241d17] to-[#1a1512] border border-[#d4a853]/40 shadow-inner">
                <div className="space-y-1">
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold tracking-wider uppercase text-[#d4a853] bg-[#d4a853]/15 px-2 py-0.5 rounded">
                    Khuyên Dùng · Trực Tiếp Trên Máy · Không Cần Qua Web Ngoài
                  </span>
                  <h4 className="text-sm font-bold text-[#f6f2eb]">
                    Đưa icon Chess Legacy ra màn hình Desktop & Điện thoại
                  </h4>
                  <p className="text-xs text-[#b8afa3]">
                    Trình duyệt Chrome / Edge trên máy bạn đã tích hợp sẵn tính năng tạo ứng dụng ra Desktop (chạy như file .exe) và màn hình chính (như file .apk), không bao giờ bị lỗi kết nối!
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap gap-2.5 items-center">
                  {isInstallable && (
                    <button
                      onClick={async () => {
                        const success = await install();
                        if (success) {
                          onClose();
                        }
                      }}
                      className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#d4a853] to-[#b38634] text-[#14110e] font-bold text-xs shadow-lg hover:brightness-110 active:scale-[0.98] transition cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      Cài Đặt Ứng Dụng Ngay (1-Click)
                    </button>
                  )}

                  <button
                    onClick={handleDownloadDesktopShortcut}
                    className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#2a241e] hover:bg-[#383028] border border-[#d4a853]/40 text-[#f6e05e] font-semibold text-xs shadow-sm transition cursor-pointer"
                    title="Tải file lối tắt mở ngay trên màn hình Desktop của bạn"
                  >
                    <FileCode className="w-4 h-4 text-[#d4a853]" />
                    <span>
                      {downloadedShortcut ? '✓ Đã tải file ChessLegacy.url!' : 'Tải File Lối Tắt Desktop (.URL)'}
                    </span>
                  </button>

                  <button
                    onClick={handleCopyLink}
                    className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-[#e2e8f0] text-xs transition"
                  >
                    {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedLink ? 'Đã sao chép link!' : 'Sao chép link web'}</span>
                  </button>
                </div>
                {downloadedShortcut && (
                  <p className="mt-2 text-[11px] text-emerald-400 font-medium">
                    → File đã được tải về thư mục Downloads. Bạn chỉ cần kéo file <strong>ChessLegacy.url</strong> ra màn hình Desktop là xong!
                  </p>
                )}
              </div>

              {/* Instructions for Desktop Windows */}
              <div className="p-4 rounded-xl bg-[#1a1613] border border-white/[0.08] space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#f6f2eb]">
                  <Monitor className="w-4 h-4 text-[#60a5fa]" />
                  <span>Cách cài đặt trên Máy Tính Windows (Thay thế hoàn toàn file .EXE)</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[11px] text-[#a8a096]">
                  <div className="p-3 rounded-lg bg-[#14110f] border border-white/[0.05] space-y-1">
                    <div className="font-bold text-[#f6f2eb] flex items-center gap-1.5">
                      <span className="w-4 h-4 rounded-full bg-[#60a5fa]/20 text-[#60a5fa] inline-flex items-center justify-center text-[10px]">
                        1
                      </span>
                      Biểu tượng cài đặt
                    </div>
                    <p>
                      Nhìn lên <strong>thanh địa chỉ</strong> của Chrome / Edge ở góc trên bên phải: Bấm vào biểu tượng <strong>Cài đặt ứng dụng</strong> (hình chiếc máy tính có mũi tên tải xuống ⨁).
                    </p>
                  </div>

                  <div className="p-3 rounded-lg bg-[#14110f] border border-white/[0.05] space-y-1">
                    <div className="font-bold text-[#f6f2eb] flex items-center gap-1.5">
                      <span className="w-4 h-4 rounded-full bg-[#60a5fa]/20 text-[#60a5fa] inline-flex items-center justify-center text-[10px]">
                        2
                      </span>
                      Nhấn Cài đặt
                    </div>
                    <p>
                      Hộp thoại xác nhận hiện ra, bạn nhấn nút <strong>Cài đặt (Install)</strong>.
                    </p>
                  </div>

                  <div className="p-3 rounded-lg bg-[#14110f] border border-white/[0.05] space-y-1">
                    <div className="font-bold text-[#f6f2eb] flex items-center gap-1.5">
                      <span className="w-4 h-4 rounded-full bg-[#60a5fa]/20 text-[#60a5fa] inline-flex items-center justify-center text-[10px]">
                        3
                      </span>
                      Icon trên Desktop
                    </div>
                    <p>
                      Windows sẽ tạo icon <strong>Chess Legacy</strong> ngay trên Desktop và Taskbar. Mở ra chạy như một ứng dụng .exe riêng biệt!
                    </p>
                  </div>
                </div>
              </div>

              {/* Instructions for Android Phone */}
              <div className="p-4 rounded-xl bg-[#1a1613] border border-white/[0.08] space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#f6f2eb]">
                  <Smartphone className="w-4 h-4 text-[#4ade80]" />
                  <span>Cách đưa ra Màn hình chính Android (Thay thế hoàn toàn file .APK)</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[11px] text-[#a8a096]">
                  <div className="p-3 rounded-lg bg-[#14110f] border border-white/[0.05] space-y-1">
                    <div className="font-bold text-[#f6f2eb] flex items-center gap-1.5">
                      <span className="w-4 h-4 rounded-full bg-[#4ade80]/20 text-[#4ade80] inline-flex items-center justify-center text-[10px]">
                        1
                      </span>
                      Mở menu trình duyệt
                    </div>
                    <p>Trên điện thoại, mở game bằng <strong>Chrome</strong> rồi bấm biểu tượng <strong>3 chấm (⋮)</strong> ở góc trên bên phải.</p>
                  </div>

                  <div className="p-3 rounded-lg bg-[#14110f] border border-white/[0.05] space-y-1">
                    <div className="font-bold text-[#f6f2eb] flex items-center gap-1.5">
                      <span className="w-4 h-4 rounded-full bg-[#4ade80]/20 text-[#4ade80] inline-flex items-center justify-center text-[10px]">
                        2
                      </span>
                      Thêm vào MH chính
                    </div>
                    <p>Chọn dòng <strong>"Cài đặt ứng dụng"</strong> hoặc <strong>"Thêm vào Màn hình chính"</strong> (Add to Home screen).</p>
                  </div>

                  <div className="p-3 rounded-lg bg-[#14110f] border border-white/[0.05] space-y-1">
                    <div className="font-bold text-[#f6f2eb] flex items-center gap-1.5">
                      <span className="w-4 h-4 rounded-full bg-[#4ade80]/20 text-[#4ade80] inline-flex items-center justify-center text-[10px]">
                        3
                      </span>
                      App như file APK
                    </div>
                    <p>Icon game xuất hiện trong màn hình chính, mở lên toàn màn hình độc lập như app native từ Play Store.</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: PACKAGING TO .EXE (WINDOWS PC) */}
          {activeTab === 'exe' && (
            <div className="space-y-4">
              {/* Error Explanation Banner */}
              <div className="p-3.5 rounded-xl bg-amber-950/40 border border-amber-500/40 flex items-start gap-3 text-amber-200">
                <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1 text-xs">
                  <div className="font-bold text-amber-300">
                    Giải thích lỗi "Failed to fetch: We could not load..." trên PWABuilder:
                  </div>
                  <p className="text-[11px] leading-relaxed text-amber-200/90">
                    Đường link hiện tại của game đang chạy trên môi trường xem trước (preview) nội bộ của Google AI Studio (được bảo vệ bằng tài khoản của bạn). Máy chủ của <strong>PWABuilder</strong> ở bên ngoài không có quyền đăng nhập vào đường link nội bộ này nên nó sẽ báo <em>"Failed to fetch"</em>.
                  </p>
                  <p className="text-[11px] font-semibold text-white">
                    → Bạn chỉ cần dùng <strong>Tab 1 (Cài Đặt Trực Tiếp)</strong> hoặc bấm <strong>"Tải File Lối Tắt Desktop (.URL)"</strong> là có ngay ứng dụng trên màn hình máy tính mà không cần qua PWABuilder!
                  </p>
                </div>
              </div>

              {/* Way 2: Nativefier / Electron (Offline 100%) */}
              <div className="p-4 rounded-xl bg-[#1a1613] border border-white/[0.08] space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#f6f2eb]">
                  <Layers className="w-4 h-4 text-[#f6e05e]" />
                  <span>Tự đóng gói thành file .EXE độc lập trên máy tính (Nativefier / Electron)</span>
                </div>
                <p className="text-xs text-[#a8a096]">
                  Nếu bạn muốn một file <code>.exe</code> nhấp đúp chạy trên Windows mà không phụ thuộc trang web ngoài, hãy mở Command Prompt (cmd) trên máy tính và chạy dòng lệnh sau:
                </p>

                <div className="relative rounded-lg bg-[#0e0c0b] border border-white/[0.08] p-3 font-mono text-[11px] text-[#f6e05e] overflow-x-auto">
                  <code>
                    npx nativefier --name "ChessLegacy" --single-instance "{currentUrl}"
                  </code>
                  <button
                    onClick={() =>
                      handleCopyCommand(
                        `npx nativefier --name "ChessLegacy" --single-instance "${currentUrl}"`,
                        'nativefier'
                      )
                    }
                    className="absolute top-2 right-2 px-2 py-1 rounded bg-white/[0.1] hover:bg-white/[0.2] text-xs text-white flex items-center gap-1 transition"
                  >
                    {copiedCmd === 'nativefier' ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    <span>{copiedCmd === 'nativefier' ? 'Đã chép' : 'Copy'}</span>
                  </button>
                </div>
                <p className="text-[11px] text-[#8c8275]">
                  * Lệnh này sẽ tự động đóng gói toàn bộ thành một file <strong>ChessLegacy.exe</strong> trong thư mục máy tính của bạn.
                </p>
              </div>

              {/* External link with note */}
              <div className="p-4 rounded-xl bg-gradient-to-br from-[#1a2230] to-[#141a24] border border-[#60a5fa]/30 space-y-2">
                <div className="flex items-center gap-2 text-sm font-bold text-[#93c5fd]">
                  <Laptop className="w-4 h-4" />
                  <span>Sử dụng PWABuilder (Chỉ hoạt động khi app đã được Publish công khai)</span>
                </div>
                <p className="text-xs text-[#cbd5e1]">
                  Khi ứng dụng được Publish hoặc đưa lên hosting công khai (như Firebase Hosting / Vercel), PWABuilder mới có thể truy cập để xuất file .msix / .exe.
                </p>

                <div className="pt-2 flex flex-wrap items-center gap-2">
                  <a
                    href={pwabuilderUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-semibold text-xs shadow-md transition"
                  >
                    <span>Mở trang PWABuilder</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <button
                    onClick={handleCopyLink}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.12] text-[#e2e8f0] text-xs transition"
                  >
                    {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedLink ? 'Đã sao chép link' : 'Sao chép link web'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: PACKAGING TO .APK (ANDROID) */}
          {activeTab === 'apk' && (
            <div className="space-y-4">
              {/* Error Explanation Banner */}
              <div className="p-3.5 rounded-xl bg-amber-950/40 border border-amber-500/40 flex items-start gap-3 text-amber-200">
                <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1 text-xs">
                  <div className="font-bold text-amber-300">
                    Lưu ý về lỗi "Failed to fetch" khi tạo APK trên PWABuilder:
                  </div>
                  <p className="text-[11px] leading-relaxed text-amber-200/90">
                    Máy chủ tạo APK của PWABuilder yêu cầu link web phải là link công khai (Public). Link preview nội bộ của AI Studio hiện được bảo mật riêng tư nên PWABuilder không quét được.
                  </p>
                  <p className="text-[11px] font-semibold text-white">
                    → Bạn chỉ cần mở Chrome trên điện thoại Android, bấm menu (⋮) rồi chọn <strong>"Cài đặt ứng dụng"</strong> (hoặc "Thêm vào màn hình chính"). Ứng dụng sẽ chạy y hệt như một file APK thật mà không cần tải qua bên thứ ba!
                  </p>
                </div>
              </div>

              {/* Bubblewrap CLI instructions */}
              <div className="p-4 rounded-xl bg-[#1a1613] border border-white/[0.08] space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#f6f2eb]">
                  <ShieldCheck className="w-4 h-4 text-[#4ade80]" />
                  <span>Tự đóng gói file .APK bằng Google Bubblewrap CLI</span>
                </div>
                <p className="text-xs text-[#a8a096]">
                  Công cụ mã nguồn mở chính thức của Google để đóng gói web thành file APK:
                </p>

                <div className="relative rounded-lg bg-[#0e0c0b] border border-white/[0.08] p-3 font-mono text-[11px] text-[#86efac] overflow-x-auto space-y-1">
                  <div>npm install -g @bubblewrap/cli</div>
                  <div>bubblewrap init --manifest="{currentUrl}/manifest.webmanifest"</div>
                  <div>bubblewrap build</div>
                  <button
                    onClick={() =>
                      handleCopyCommand(
                        `npm install -g @bubblewrap/cli\nbubblewrap init --manifest="${currentUrl}/manifest.webmanifest"\nbubblewrap build`,
                        'bubblewrap'
                      )
                    }
                    className="absolute top-2 right-2 px-2 py-1 rounded bg-white/[0.1] hover:bg-white/[0.2] text-xs text-white flex items-center gap-1 transition"
                  >
                    {copiedCmd === 'bubblewrap' ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    <span>{copiedCmd === 'bubblewrap' ? 'Đã chép' : 'Copy'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-white/[0.08] bg-[#1a1613] flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-[#a8a096]">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span>PWA & Chế độ Offline đã sẵn sàng</span>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] text-[#f6f2eb] font-medium transition cursor-pointer"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
