import { useState } from 'react';
import { BookOpen, Sparkles, Shield, ArrowRight, CheckCircle2, Play } from 'lucide-react';
import { type BoardThemeId } from '../boardConfig';

interface StudyPanelProps {
  themeId: BoardThemeId;
  soundEnabled: boolean;
  availablePoints: number;
  onStartStudyOpening: (openingId: string) => void;
}

interface OpeningLesson {
  id: string;
  stage: 'opening' | 'middlegame';
  name: string;
  category: string;
  difficulty: string;
  description: string;
  steps: string[];
  rewardPoints: number;
}

const LESSONS: OpeningLesson[] = [
  {
    id: 'three_pawn_defense',
    stage: 'opening',
    name: 'Phòng thủ 3 tốt (3-Pawn Defense)',
    category: 'Khai cuộc chiến thuật',
    difficulty: 'Cơ bản',
    description: 'Chiến thuật phòng thủ đặc trưng của bàn cờ 8×20: tích trữ 9 điểm câu đố, đưa Vua từng bước từ E1 sang F1 rồi lên G1 (Trắng) hoặc E20 sang F20 rồi lên G20 (Đen), sau đó triệu hồi 3 tốt hàng 2 (hoặc 19) vào các ô F, G, H để thiết lập bức tường vững chắc.',
    steps: [
      'Bước 1: Tích trữ đủ 9 điểm từ việc giải câu đố.',
      'Bước 2: Di chuyển Vua từng bước: từ E1 sang F1, rồi tiếp tục lên G1 (Trắng) hoặc E20 sang F20 rồi lên G20 (Đen).',
      'Bước 3: Triệu hồi 3 tốt từ hàng ngang số 2 (Trắng) hoặc số 19 (Đen) lần lượt vào các ô F, G, H để hoàn tất khai cuộc.'
    ],
    rewardPoints: 9
  },
  {
    id: 'castle_breach_attack',
    stage: 'middlegame',
    name: 'Cách công phá thành vua',
    category: 'Trung cuộc chiến thuật',
    difficulty: 'Chiến thuật',
    description: 'Đưa các quân nặng lên trung tâm, sau đó tìm góc có sơ hở để tấn công (vd: cấu trúc tốt bảo vệ khúc đó yếu thì hi sinh tốt hoặc các quân nhẹ tấn công, sau đó đưa quân nặng ra xâm nhập thành vua).',
    steps: [
      'Bước 1: Đưa các quân nặng (Hậu, Xe) từ thành mình lên đóng vững tại trung tâm.',
      'Bước 2: Nhận diện vòng Tốt bảo vệ dâng cao của đối phương (con dưới bảo vệ con trên) và xếp sẵn Tượng, Hậu-Xe, Mã khóa chặt mắt xích cùng hàng đáy.',
      'Bước 3: Thí Tượng (hoặc Tốt) đập thẳng vào mắt xích bảo vệ, buộc Tốt phía dưới ăn lên và bỏ trống hành lang xuyên thẳng xuống hàng đáy.',
      'Bước 4: Quân nặng không dừng ở ô Tốt vừa bỏ mà lao thẳng xuyên qua xuống tận hàng đáy (có Mã và Xe yểm trợ) để chiếu hết Vua.'
    ],
    rewardPoints: 0
  }
];

export function StudyPanel({
  themeId,
  soundEnabled,
  availablePoints,
  onStartStudyOpening,
}: StudyPanelProps) {
  const [selectedLesson, setSelectedLesson] = useState<OpeningLesson | null>(null);

  return (
    <div className="flex flex-col gap-4 text-[#f3efe9]">
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
        <div className="flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-[#e8c16d]" aria-hidden="true" />
          <h3 className="font-display text-base font-semibold text-[#f6f2eb]">
            Học khai cuộc cờ 8×20
          </h3>
        </div>
        <span className="text-xs font-mono text-[#e8c16d] bg-[#d4a853]/15 px-2.5 py-1 rounded-lg border border-[#d4a853]/30">
          Điểm: {availablePoints}
        </span>
      </div>

      {!selectedLesson ? (
        <div className="space-y-4">
          <p className="text-xs text-[#a8a096] leading-relaxed">
            Khám phá các bài học khai cuộc và trung cuộc trên bàn cờ 8×20, nắm vững cách tích trữ điểm và triển khai tấn công.
          </p>

          <section className="rounded-xl bg-[#100e0c] border border-white/[0.08] p-3 space-y-2.5">
            <h4 className="text-xs font-semibold text-[#f6f2eb] uppercase tracking-wider border-b border-white/[0.06] pb-1.5">
              Khai cuộc
            </h4>
            <div className="space-y-2">
              {LESSONS.filter((lesson) => lesson.stage === 'opening').map((lesson) => (
                <div
                  key={lesson.id}
                  className="rounded-xl bg-[#141210] border border-white/[0.08] p-3.5 flex flex-col gap-3 hover:border-[#d4a853]/40 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] uppercase font-semibold tracking-wider text-[#e8c16d] bg-[#d4a853]/15 px-2 py-0.5 rounded">
                        {lesson.category} · {lesson.difficulty}
                      </span>
                      <h5 className="font-display text-sm font-semibold text-[#f6f2eb] mt-1.5">
                        {lesson.name}
                      </h5>
                    </div>
                    <span className="text-xs font-mono text-[#a8a096] shrink-0 tabular-nums">
                      Yêu cầu: {lesson.rewardPoints}đ
                    </span>
                  </div>

                  <p className="text-xs text-[#b7afa4] line-clamp-2">
                    {lesson.description}
                  </p>

                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/[0.06]">
                    <button
                      type="button"
                      onClick={() => setSelectedLesson(lesson)}
                      className="text-xs font-medium text-[#e8c16d] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>Xem chi tiết các bước</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onStartStudyOpening(lesson.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#d4a853] hover:bg-[#e0b868] text-[#141210] text-xs font-semibold cursor-pointer transition-colors"
                    >
                      <Play className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true" />
                      <span>Thực hành ngay</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-xl bg-[#100e0c] border border-white/[0.08] p-3 space-y-2.5">
            <h4 className="text-xs font-semibold text-[#f6f2eb] uppercase tracking-wider border-b border-white/[0.06] pb-1.5">
              Trung cuộc
            </h4>
            <div className="space-y-2">
              {LESSONS.filter((lesson) => lesson.stage === 'middlegame').map((lesson) => (
                <div
                  key={lesson.id}
                  className="rounded-xl bg-[#141210] border border-white/[0.08] p-3.5 flex flex-col gap-3 hover:border-[#d4a853]/40 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] uppercase font-semibold tracking-wider text-[#e8c16d] bg-[#d4a853]/15 px-2 py-0.5 rounded">
                        {lesson.category} · {lesson.difficulty}
                      </span>
                      <h5 className="font-display text-sm font-semibold text-[#f6f2eb] mt-1.5">
                        {lesson.name}
                      </h5>
                    </div>
                    <span className="text-xs font-mono text-[#a8a096] shrink-0 tabular-nums">
                      Yêu cầu: {lesson.rewardPoints}đ
                    </span>
                  </div>

                  <p className="text-xs text-[#b7afa4] line-clamp-2">
                    {lesson.description}
                  </p>

                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/[0.06]">
                    <button
                      type="button"
                      onClick={() => setSelectedLesson(lesson)}
                      className="text-xs font-medium text-[#e8c16d] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>Xem chi tiết các bước</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onStartStudyOpening(lesson.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#d4a853] hover:bg-[#e0b868] text-[#141210] text-xs font-semibold cursor-pointer transition-colors"
                    >
                      <Play className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true" />
                      <span>Thực hành ngay</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setSelectedLesson(null)}
              className="text-xs text-[#a8a096] hover:text-[#f3efe9] inline-flex items-center gap-1 cursor-pointer"
            >
              <ArrowRight className="w-3.5 h-3.5 rotate-180" aria-hidden="true" />
              <span>Quay lại danh sách</span>
            </button>
            <span className="text-xs text-[#e8c16d] font-medium">{selectedLesson.name}</span>
          </div>

          <div className="rounded-xl bg-[#141210] border border-white/[0.08] p-4 space-y-3">
            <h4 className="text-xs font-semibold text-[#f6f2eb] uppercase tracking-wider">
              Hướng dẫn từng bước ({selectedLesson.name}):
            </h4>
            <div className="space-y-2.5">
              {selectedLesson.steps.map((step, idx) => (
                <div key={idx} className="flex items-start gap-2.5 text-xs text-[#d5cdc2]">
                  <CheckCircle2 className="w-4 h-4 text-[#7db580] shrink-0 mt-0.5" aria-hidden="true" />
                  <span className="leading-relaxed">{step}</span>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between gap-3">
              <span className="text-[11px] text-[#8e867c]">
                Bấm thực hành để bắt đầu ván đấu tự do với cấu trúc này.
              </span>
              <button
                type="button"
                onClick={() => onStartStudyOpening(selectedLesson.id)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#d4a853] hover:bg-[#e0b868] text-[#141210] text-xs font-semibold cursor-pointer transition-colors shrink-0"
              >
                <Play className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true" />
                <span>Bắt đầu thực hành</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
