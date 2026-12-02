import type {Locale} from '@/i18n/config'

type Copy = {
  preview: string
  activity: string
  project: string
  terminal: string
  vnc: string
}
export const v2DemoCopy: Record<Locale, Copy> = {
  'zh-CN': {preview:'2.0 交互演示', activity:'查看 Codex 在 home-lab 上的测试任务，接管或停止任务。', project:'核对 SSH 账户、项目目录和有效时间，再决定是否允许这次访问。', terminal:'编辑 Codex 留下的命令草稿，或在同一个 SSH 会话里接管输入。', vnc:'在 home-lab 和 edge-node 两个桌面之间切换，每个标签保留自己的内容。'},
  'zh-TW': {preview:'2.0 互動示範', activity:'查看 Codex 在 home-lab 的測試工作，接管或停止工作。', project:'核對 SSH 帳號、專案目錄和有效時間，再決定是否允許這次存取。', terminal:'編輯 Codex 留下的指令草稿，或接管同一個 SSH 工作階段。', vnc:'在 home-lab 與 edge-node 之間切換，每個分頁保留自己的桌面內容。'},
  en:{preview:'2.0 interactive demo',activity:'Inspect the Codex test on home-lab, take it over or stop it.',project:'Review the SSH account, project directory and time limit before granting access.',terminal:'Edit the command drafted by Codex or take over the same SSH session.',vnc:'Switch between home-lab and edge-node. Each tab keeps its own desktop.'},
  ja:{preview:'2.0 操作デモ',activity:'home-lab で Codex のテストを確認し、引き継ぎや停止を試せます。',project:'SSH アカウント、プロジェクトの場所、制限時間を確認してアクセスを許可します。',terminal:'Codex のコマンド下書きを編集するか、同じ SSH セッションを引き継ぎます。',vnc:'home-lab と edge-node を切り替えます。各タブにデスクトップの状態が残ります。'},
  ko:{preview:'2.0 대화형 데모',activity:'home-lab에서 Codex의 테스트를 확인하고 직접 제어하거나 중지하세요.',project:'SSH 계정과 프로젝트 디렉터리, 제한 시간을 확인하고 접근을 승인하세요.',terminal:'Codex의 명령 초안을 편집하거나 같은 SSH 세션을 직접 제어하세요.',vnc:'home-lab과 edge-node 사이를 전환하세요. 각 탭은 자체 데스크톱 상태를 유지합니다.'},
  de:{preview:'Interaktive Demo 2.0',activity:'Prüfe den Codex-Test auf home-lab, übernimm ihn oder halte ihn an.',project:'Prüfe SSH-Konto, Projektverzeichnis und Zeitlimit, bevor du den Zugriff erlaubst.',terminal:'Bearbeite den Befehlsentwurf von Codex oder übernimm die SSH-Sitzung.',vnc:'Wechsle zwischen home-lab und edge-node. Jeder Tab behält seinen Desktop.'},
  fr:{preview:'Démo interactive 2.0',activity:'Consultez le test de Codex sur home-lab, reprenez la main ou arrêtez-le.',project:'Vérifiez le compte SSH, le dossier du projet et la durée avant d’autoriser l’accès.',terminal:'Modifiez la commande proposée par Codex ou reprenez la main dans la même session SSH.',vnc:'Passez de home-lab à edge-node. Chaque onglet conserve son bureau.'},
  ru:{preview:'Интерактивная демонстрация 2.0',activity:'Проверьте тест Codex на home-lab, перехватите управление или остановите его.',project:'Проверьте учётную запись SSH, каталог проекта и срок доступа перед подтверждением.',terminal:'Измените черновик команды Codex или перехватите управление сеансом SSH.',vnc:'Переключайтесь между home-lab и edge-node. Вкладки сохраняют состояние рабочих столов.'},
}
