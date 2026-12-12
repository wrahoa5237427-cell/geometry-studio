#!/usr/bin/env python3
# patch89 (engine/gs_bridge.js): khi trên trang có đồ thị và trục hình xuất đang BẬT TỰ ĐỘNG (người dùng chưa chọn),
# dòng điều kiện "hệ trục" nói đúng nguyên nhân (trục tự bật vì có đồ thị) và KHÔNG đưa nút "Tắt hệ trục" vô nghĩa
# (tắt trục khi còn đồ thị chỉ làm hình sai). Gốc của vấn đề là đồ thị — dòng "đồ thị" đã nêu.
import sys, shutil
P = '/home/claude/gs/m13/src/engine/gs_bridge.js'
s = open(P, encoding='utf-8').read()
if 'vì trên trang có đồ thị' in s:
    print('patch89 đã áp rồi'); sys.exit(0)
shutil.copyfile(P, P + '.bak-r89')
old_bad = """        bad: 'Hình xuất ra đang vẽ hệ trục: tuỳ chọn “Vẽ hệ trục” trong hộp Xuất hình sang LaTeX (mục Hệ trục và lưới), độc lập với trục trên trang vẽ (' + axState() + '). Engine chỉ xử lý hình hình học thuần tuý.',
        fix: { label: 'Tắt hệ trục của hình xuất', run() { TZ.axes = 0; TZ._axSet = 1; try { tzSave(); } catch (e) { /* bỏ qua */ } } } },"""
new_bad = """        bad: (g && !TZ._axSet)
          ? 'Hình xuất ra đang vẽ hệ trục vì trên trang có đồ thị (trục tự theo hình, độc lập với trục trên trang vẽ: ' + axState() + '). Ẩn hoặc xoá đồ thị thì trục này tự tắt.'
          : 'Hình xuất ra đang vẽ hệ trục: tuỳ chọn “Vẽ hệ trục” trong hộp Xuất hình sang LaTeX (mục Hệ trục và lưới), độc lập với trục trên trang vẽ (' + axState() + '). Engine chỉ xử lý hình hình học thuần tuý.',
        fix: (g && !TZ._axSet) ? null : { label: 'Tắt hệ trục của hình xuất', run() { TZ.axes = 0; TZ._axSet = 1; try { tzSave(); } catch (e) { /* bỏ qua */ } } } },"""
assert s.count(old_bad) == 1, s.count(old_bad)
s = s.replace(old_bad, new_bad)
open(P, 'w', encoding='utf-8').write(s)
print('patch89 OK')
