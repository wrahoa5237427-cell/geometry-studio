# Cách viết lời giải như người thầy

Mẫu chuẩn là lời giải Bài IV trong [[mau]]. Đọc nó một lần rồi viết theo. Tài liệu này là bảng tra khi viết.

## 1. Mấu chốt trước, chữ sau
Lời giải đẹp xoay quanh một MẤU CHỐT: một quan hệ khiến phần còn lại gần như hiển nhiên. Bài IV có hai mấu chốt: bốn điểm K, P, E, F nằm trên một đường tròn nên KP // BC (rồi đường trung tuyến HI chia đôi KP); và cặp tam giác đồng dạng IBG, HED. Nêu mấu chốt đúng lúc nó xuất hiện, đừng giấu trong đống biến đổi. Mấu chốt tìm được ở bước khám phá (`gs_read_figure`, thử khẳng định); viết chữ đẹp mà không có mấu chốt thì lời giải vẫn dài.

## 2. Đừng viết ... hãy viết ...
Các cặp dưới đây lấy từ chính bản dài dòng đã bị thầy chê.

- Đừng: "Theo Bổ đề 1, H là tâm đường tròn nội tiếp tam giác DEF ✓."
  Hãy: dùng thẳng điều cần ở chỗ cần, ví dụ "Ta có $\goc{EDF}=\goc{ADF}+\goc{ADE}=180^\circ-2\goc{BAC}$"; cần tính chất quen thuộc thì chứng minh một dòng tại chỗ.
- Đừng: "Hai đoạn KE và PF cắt nhau tại H nên KPEF là tứ giác lồi, do đó E, F cùng phía đối với KP. Theo quỹ tích cung chứa góc, K, P, E, F cùng thuộc một đường tròn ✓."
  Hãy: "Suy ra $\goc{KEP}=\goc{KFP}$ nên tứ giác $KPEF$ nội tiếp."
- Đừng: "Vì F thuộc đoạn AB nên tia DF nằm trong góc ADB, do đó góc ADF = 90° − góc BDF."
  Hãy: "$\goc{ADF}=90^\circ-\goc{BAC}$" (sau khi đã có $\goc{BDF}=\goc{BAC}$ từ tứ giác nội tiếp).
- Đừng: "Hai góc EKP và EBC ở vị trí đồng vị: tia KE cùng hướng tia BE (K thuộc đoạn BE) và P, C nằm cùng phía đường thẳng BE."
  Hãy: "Hai góc $\goc{EKP}$ và $\goc{EBC}$ đồng vị nên $KP\parallel BC$."
- Đừng: "Trong tam giác KLP (không suy biến vì P không thuộc BE ✓), ..."
  Hãy: "Trong tam giác $KLP$, ..."
- Đừng: "Hai đường thẳng này phân biệt vì L không thuộc HI ✓."
  Hãy: bỏ hẳn câu.
- Đừng: "**Bước 3.3.** Tính chất của G."
  Hãy: bỏ tiêu đề; viết thẳng lập luận, mỗi ý một đoạn.
- Đừng: "Đặt α = ∠BAC, β = ∠ABC, γ = ∠ACB (cả ba đều nhọn). Vì tam giác nhọn nên D, E, F nằm trong các cạnh và H nằm trong tam giác."
  Hãy: viết thẳng $\goc{BAC}$; không nhắc điều hình đã cho thấy.
- Đừng: "Dấu ✓ đặt cạnh một khẳng định nghĩa là đã được GSFacts kiểm chứng. Danh sách đầy đủ ở Phụ lục A."
  Hãy: không có câu này, không có phụ lục; bằng chứng nằm ở nháp.

## 3. Ngân hàng câu
- Dẫn dắt: "Ta có", "Vì ... nên ...", "Suy ra", "Do đó", "Mà", "Lại có", "Tương tự", "Khi đó", "Từ đó", "Vậy".
- Lý do ngắn trong ngoặc: (vì $IE=IB$), (cùng chắn cung $EF$), (góc nội tiếp), (góc ở tâm và góc nội tiếp cùng chắn cung $EF$), (đồng vị), (so le trong), (đối đỉnh), (cùng phụ với $\goc{BAC}$), (g.g), (c.g.c), (đường trung bình), (trung tuyến ứng với cạnh huyền), (tính chất phân giác), (đối xứng qua $H$).
- Nội tiếp: "Tứ giác $ABDE$ có $\goc{ADB}=\goc{AEB}=90^\circ$ nên nội tiếp (đường tròn đường kính $AB$)." hoặc "$\goc{FDE}=\goc{FIE}$ nên $DFEI$ là tứ giác nội tiếp." hoặc "tứ giác $KPEF$ nội tiếp nên $\goc{EKP}=\goc{EFP}$".
- Song song: "Hai góc ... đồng vị (so le trong) và bằng nhau nên $a\parallel b$."
- Đồng dạng: "$\triangle HED\sim\triangle IBG$ (g.g), suy ra $\dfrac{HD}{HE}=\dfrac{IG}{IB}$." Viết đỉnh theo đúng thứ tự tương ứng.
- Kết: "Vậy ..." rồi `\hfill $\blacksquare$`.

## 4. Nhịp và độ dài
- Mỗi ý khoảng 60 đến 200 chữ; ý khó nhất không quá khoảng 350 chữ. Cả bài ba ý thường 400 đến 700 chữ.
- Một đoạn một ý, không quá khoảng 5 dòng in. Xuống dòng (một dòng trống) sau mỗi mốc lập luận.
- Quá ba dấu "=" nối nhau trong một dòng chữ thì đặt chuỗi trong `\[ ... \]`.
- Biến đổi tỉ số liên tiếp là dấu hiệu chưa tìm ra cách hay: thử góc, đồng dạng, đường trung bình, hình bình hành trước.

## 5. Điểm phụ và ẩn phụ
- Tối đa một đến hai điểm phụ mỗi bài, phải tự nhiên (trung điểm, giao điểm, điểm đối xứng, hình chiếu). Đặt tên bằng chữ cái chưa dùng. Ba điểm phụ trở lên là chưa tìm ra cách hay: quay lại bước khám phá.
- Ẩn phụ (α, β, γ, x...) chỉ khi một biểu thức dài xuất hiện từ bốn lần trở lên. Ở Bài IV, viết thẳng $\goc{BAC}$ gọn hơn đặt α.

## 6. Thang kiến thức
- Mức 1 (mặc định, THCS, vào 10 chuyên): góc nội tiếp, góc ở tâm, góc tạo bởi tia tiếp tuyến và dây, tứ giác nội tiếp, tam giác đồng dạng, định lí Thalès thuận và đảo, đường trung bình, tính chất phân giác, hệ thức lượng, đường tròn đường kính, tiếp tuyến, hình bình hành, đối xứng, phương tích (dùng được khi bài về tích đoạn thẳng).
- Mức 2 (chỉ khi thầy cho phép, hoặc thật sự không có cách sơ cấp ngắn): Ceva, Menelaus, trục đẳng phương, vị tự, hàng điều hoà, nghịch đảo, cực và đối cực, Pascal. Phải dùng thì phát biểu định lí một dòng rồi áp dụng.
- Mức 3 (chỉ khi thầy yêu cầu): toạ độ, vectơ, số phức, lượng giác.
- Lỗi nặng nhất: lời giải ngắn nhưng nhồi kiến thức cao, học sinh đọc không hiểu tư duy. Mỗi bước phải sinh ra từ bước trước; điểm phụ xuất hiện đúng lúc cần.

## 7. Phương pháp thầy yêu cầu
Dùng đúng phương pháp (ví dụ "phương tích", "tam giác đồng dạng", "góc nội tiếp") và để nó xuất hiện trong lời giải bằng chính tên gọi quen thuộc (ví dụ "theo phương tích của điểm A đối với đường tròn ...") để `gs_audit_solution(method=...)` nhận ra. Không tự ý đổi sang cách khác dù ngắn hơn; thấy cách hay hơn thì nói riêng một dòng cuối trả lời.
