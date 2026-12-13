<template>
  <div class="screen-page" ref="shellElement">
    <WorkspaceTabs
      :tabs="castTabItems"
      :active-key="activeTabKey"
      @select="activateTab"
      @close="closeTab">
      <template #icon>
        <svg class="workspace-tab__icon" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M4.5 3.5L12.5 8L4.5 12.5V3.5Z" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </template>
    </WorkspaceTabs>

    <ScreencastStage
      :fill-mode="effectiveFillMode"
      :show-last-frame-overlay="shouldShowLastFrameOverlay"
      :last-frame-overlay-url="lastFrameOverlayUrl"
      @refs-change="syncScreencastStageRefs"
      @playback-interrupted="handlePlaybackInterrupted"
      @pointerdown="handlePointerDown"
      @pointerup="handlePointerUp"
      @pointermove="handlePointerMove"
      @pointercancel="handlePointerCancel"
      @lostpointercapture="handlePointerCaptureLost"
      @mousedown="handleMouseDown"
      @contextmenu="handleInputMappingStageContextMenu">
      <div v-if="!hasCastTabs" class="empty-state">
        <svg class="empty-state__icon" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M7 5.5L18 12L7 18.5V5.5Z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        <div class="empty-state__title">{{ t('Screencast.NoDeviceSelected', '未选中设备') }}</div>
        <div class="empty-state__desc">{{ t('Screencast.SelectDevicePrompt', '请在首页选择一个设备来启动投屏') }}</div>
      </div>
      <div v-if="debugMode && isVideoStatsOverlayVisible" class="video-debug-overlay">
        <div class="video-debug-overlay__title">{{ t('Screencast.VideoStats', '视频统计信息') }}</div>
        <div class="video-debug-overlay__grid">
          <template v-for="row in videoDebugStatsRows" :key="row.label">
            <span class="video-debug-overlay__label">{{ row.label }}</span>
            <span class="video-debug-overlay__value">{{ row.value }}</span>
          </template>
        </div>
      </div>
      <div
        v-if="isInputMappingEditMode"
        class="input-mapping-edit-scrim"
        aria-hidden="true"
        @pointerdown="blockInputMappingEditPointer"
        @pointermove="blockInputMappingEditPointer"
        @pointerup="blockInputMappingEditPointer"
        @mousedown="blockInputMappingEditPointer"
        @mouseup="blockInputMappingEditPointer"
        @wheel="blockInputMappingEditPointer"
      ></div>
      <div v-if="hasCastTabs && inputMappingStickers.length > 0 && (isInputMappingEditMode || isInputMappingHintsVisible)" class="input-mapping-sticker-layer" aria-hidden="true">
        <svg v-if="isInputMappingEditMode && getInputMappingSwipePathPolyline()" class="input-mapping-swipe-path">
          <polyline :points="getInputMappingSwipePathPolyline()" />
        </svg>
        <div
          v-for="sticker in inputMappingStickers"
          :key="sticker.bindingId"
          class="input-mapping-sticker"
          :class="[
            `input-mapping-sticker--${sticker.shape}`,
            {
              'input-mapping-sticker--editing': isInputMappingEditMode,
              'input-mapping-sticker--selected': selectedInputMappingStickerId === sticker.bindingId
            }
          ]"
          :style="getInputMappingStickerStyle(sticker)"
          @click.stop="selectInputMappingSticker(sticker)"
          @pointerdown="startInputMappingStickerDrag($event, sticker)"
          @pointermove="moveInputMappingStickerDrag"
          @pointerup="finishInputMappingStickerDrag"
          @pointercancel="finishInputMappingStickerDrag"
          @contextmenu="openInputMappingStickerConfig($event, sticker)"
        >
          <template v-if="(sticker.shape === 'joystick' || sticker.shape === 'look') && sticker.dpadKeys">
            <div class="input-mapping-sticker__dpad">
              <span></span>
              <span class="input-mapping-sticker__dpad-key">{{ sticker.dpadKeys.up }}</span>
              <span></span>
              <span class="input-mapping-sticker__dpad-key">{{ sticker.dpadKeys.left }}</span>
              <span class="input-mapping-sticker__dpad-center">
                <Eye20Regular v-if="sticker.shape === 'look'" />
              </span>
              <span class="input-mapping-sticker__dpad-key">{{ sticker.dpadKeys.right }}</span>
              <span></span>
              <span class="input-mapping-sticker__dpad-key">{{ sticker.dpadKeys.down }}</span>
              <span></span>
            </div>
          </template>
          <template v-else-if="sticker.shape === 'aimArea'">
            <div class="input-mapping-sticker__aim-area">
              <span class="input-mapping-sticker__aim-handle input-mapping-sticker__aim-handle--nw" @pointerdown="startInputMappingAimAreaResize($event, sticker, -1, -1)"></span>
              <span class="input-mapping-sticker__aim-handle input-mapping-sticker__aim-handle--ne" @pointerdown="startInputMappingAimAreaResize($event, sticker, 1, -1)"></span>
              <span class="input-mapping-sticker__aim-handle input-mapping-sticker__aim-handle--sw" @pointerdown="startInputMappingAimAreaResize($event, sticker, -1, 1)"></span>
              <span class="input-mapping-sticker__aim-handle input-mapping-sticker__aim-handle--se" @pointerdown="startInputMappingAimAreaResize($event, sticker, 1, 1)"></span>
            </div>
          </template>
          <template v-else>
            <div class="input-mapping-sticker__key">{{ sticker.keyText }}</div>
            <div v-if="sticker.label" class="input-mapping-sticker__label" :class="{ 'input-mapping-sticker__label--hidden': !sticker.labelEnabled }">{{ sticker.label }}</div>
          </template>
        </div>
      </div>
      <div
        v-if="isInputMappingEditMode && inputMappingContextMenu.visible"
        class="input-mapping-palette"
        :style="getInputMappingPaletteStyle()"
        @pointerdown.stop
        @click.stop
        @contextmenu.prevent.stop
      >
        <button
          v-for="item in inputMappingStickerPaletteItems"
          :key="item.type"
          type="button"
          class="input-mapping-palette__item"
          @click="addInputMappingStickerFromPalette(item.type)"
        >
          <span class="input-mapping-palette__icon">
            <component :is="item.iconComponent" />
          </span>
          <span>{{ item.title }}</span>
        </button>
      </div>
      <div
        v-if="isInputMappingEditMode && selectedInputMappingSticker"
        class="input-mapping-config-panel"
        :style="getInputMappingConfigPanelStyle()"
        @pointerdown.stop
        @click.stop
        @contextmenu.prevent.stop
      >
        <div class="input-mapping-config-panel__body">
          <div class="input-mapping-config-panel__title">{{ selectedInputMappingConfigTitle }}</div>
          <label v-if="selectedInputMappingCanEditTrigger">
            <span>触发按键</span>
            <button
              type="button"
              class="input-mapping-config-panel__capture-btn"
              @click="startInputMappingTriggerCapture"
              @mousedown="captureSelectedInputMappingMouseButton"
              @mouseup.stop.prevent
              @pointerup.stop.prevent
              @contextmenu.prevent
            >
              {{ inputMappingCaptureBindingId ? '按下按键...' : (selectedInputMappingSticker.keyText || '捕获按键') }}
            </button>
          </label>
          <label v-if="selectedInputMappingJoystickDirectionBindings.length > 0">
            <span>方向按键</span>
            <div class="input-mapping-config-panel__dpad-bindings">
              <button
                v-for="item in selectedInputMappingJoystickDirectionBindings"
                :key="item.binding.id"
                type="button"
                class="input-mapping-config-panel__capture-btn"
                @click="startInputMappingBindingTriggerCapture(item.binding.id, $event)"
                @mousedown="captureSelectedInputMappingMouseButton"
                @mouseup.stop.prevent
                @pointerup.stop.prevent
                @contextmenu.prevent
              >
                {{ item.title }} {{ inputMappingCaptureBindingId === item.binding.id ? '按下按键...' : getInputMappingTriggerText(item.binding) }}
              </button>
            </div>
          </label>
          <label v-if="selectedInputMappingPressMode">
            <span>操作方式</span>
            <select class="input-mapping-config-panel__select" :value="selectedInputMappingPressMode" @change="updateSelectedInputMappingPressMode">
              <option value="tap">单击</option>
              <option value="hold">可长按</option>
            </select>
          </label>
          <label>
            <span>备注</span>
            <input type="text" maxlength="5" :value="selectedInputMappingStickerLabelText" placeholder="建议 5 字以内" @input="updateSelectedInputMappingLabel" />
          </label>
          <label v-if="selectedInputMappingJoystickBindings.length > 0">
            <span>操作方式</span>
            <select class="input-mapping-config-panel__select" :value="selectedInputMappingJoystickControlMode" @change="updateSelectedInputMappingJoystickControlMode">
              <option value="slide">滑动控制</option>
              <option value="tap">点击控制</option>
            </select>
          </label>
          <label v-if="selectedInputMappingJoystickBindings.length > 0">
            <span>{{ selectedInputMappingSticker?.shape === 'look' ? '幅度' : '大小' }}</span>
            <input
              type="number"
              min="1"
              max="200"
              :value="selectedInputMappingJoystickSizePercent"
              @input="updateSelectedInputMappingJoystickSize"
              @change="updateSelectedInputMappingJoystickSize"
            />
          </label>
          <label v-if="selectedInputMappingRapidTapAction">
            <span>操作方式</span>
            <select class="input-mapping-config-panel__select" :value="selectedInputMappingRapidTapAction.mode" @change="updateSelectedInputMappingRapidTapMode">
              <option value="whileHeld">长按连点</option>
              <option value="burst">按键后连点</option>
            </select>
          </label>
          <label v-if="selectedInputMappingRapidTapAction">
            <span>{{ selectedInputMappingRapidTapAction.mode === 'burst' ? '连点次数' : '每秒连点次数' }}</span>
            <input
              type="number"
              min="1"
              :max="selectedInputMappingRapidTapAction.mode === 'burst' ? 200 : 60"
              :value="selectedInputMappingRapidTapAction.mode === 'burst' ? (selectedInputMappingRapidTapAction.tapCount || 20) : selectedInputMappingRapidTapAction.tapsPerSecond"
              @change="updateSelectedInputMappingRapidTapCount"
            />
          </label>
          <label v-if="selectedInputMappingSwipeAction">
            <span>轨迹</span>
            <button
              type="button"
              class="input-mapping-config-panel__capture-btn"
              @click="toggleSelectedInputMappingSwipeDrawing"
            >
              {{ isSelectedInputMappingSwipeDrawing ? '停止绘制' : '绘制轨迹' }}
            </button>
          </label>
          <label v-if="selectedInputMappingSwipeAction">
            <span>直线轨迹</span>
            <button
              type="button"
              class="input-mapping-config-panel__switch"
              :class="{ 'is-off': selectedInputMappingSwipeAction.straight !== true }"
              @click="updateSelectedInputMappingSwipeStraight"
            ></button>
          </label>
          <label v-if="selectedInputMappingSwipeAction">
            <span>起始停留(ms)</span>
            <input
              type="number"
              min="0"
              max="5000"
              :value="selectedInputMappingSwipeAction.startHoldMs || 0"
              @change="updateSelectedInputMappingSwipeStartHold"
            />
          </label>
          <label v-if="selectedInputMappingMouseLookAction">
            <span>X 轴范围</span>
            <input
              type="number"
              min="1"
              max="200"
              :value="selectedInputMappingMouseLookRangePercent.x"
              @input="updateSelectedInputMappingMouseLookRange('x', $event)"
              @change="updateSelectedInputMappingMouseLookRange('x', $event)"
            />
          </label>
          <label v-if="selectedInputMappingMouseLookAction">
            <span>Y 轴范围</span>
            <input
              type="number"
              min="1"
              max="200"
              :value="selectedInputMappingMouseLookRangePercent.y"
              @input="updateSelectedInputMappingMouseLookRange('y', $event)"
              @change="updateSelectedInputMappingMouseLookRange('y', $event)"
            />
          </label>
          <label>
            <span>开启此提示</span>
            <button
              type="button"
              class="input-mapping-config-panel__switch"
              :class="{ 'is-off': selectedInputMappingSticker.labelEnabled === false }"
              @click="toggleSelectedInputMappingStickerEnabled"
            ></button>
          </label>
          <button type="button" class="input-mapping-config-panel__delete" @click="deleteSelectedInputMappingBinding">
            删除按键
          </button>
        </div>
      </div>
    </ScreencastStage>

    <div v-if="hasCastTabs && isClipboardWindowVisible" :ref="remoteClipboard.clipboardFloatElement" class="clipboard-float" :style="clipboardWindowStyle">
      <div class="clipboard-float__header" @pointerdown="startClipboardDrag">
        <span class="clipboard-float__title">{{ t('Screencast.RemoteClipboard', '远端剪贴板') }}</span>
        <div class="clipboard-float__actions" @pointerdown.stop>
          <button type="button" class="clipboard-float__btn" @click="readClipboard">{{ t('Screencast.ClipboardRead', '读取') }}</button>
          <button type="button" class="clipboard-float__btn" @click="syncClipboard">{{ t('Screencast.ClipboardSync', '同步') }}</button>
          <button type="button" class="clipboard-float__btn" @click="pasteClipboard">{{ t('Screencast.ClipboardPaste', '粘贴') }}</button>
          <button type="button" class="clipboard-float__btn clipboard-float__btn--close" @click="closeClipboardWindow">
            <svg viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M4 4L12 12M12 4L4 12" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </button>
        </div>
      </div>

      <textarea
        v-model="clipboardText"
        class="clipboard-float__editor"
        :placeholder="t('Screencast.ClipboardPlaceholder', '这里显示远端设备当前剪贴板内容')"
        spellcheck="false"
      ></textarea>

      <div class="clipboard-float__footer">
        <span class="clipboard-float__status">{{ clipboardStatusText }}</span>
        <div class="clipboard-float__indicators">
          <span v-if="isClipboardLoading" class="clipboard-float__hint">{{ t('Screencast.ClipboardReading', '读取中...') }}</span>
          <span v-else-if="isClipboardSaving" class="clipboard-float__hint">{{ t('Screencast.ClipboardSyncing', '同步中...') }}</span>
          <div class="clipboard-float__sync-indicator" :class="{ 'is-active': isClipboardLoading || isClipboardSaving }"></div>
        </div>
      </div>
    </div>

    <div v-if="isInputMappingProfileDialogVisible" class="input-mapping-profile-dialog-backdrop" @click.self="closeInputMappingProfileDialog">
      <div class="input-mapping-profile-dialog">
        <div class="input-mapping-profile-dialog__header">
          <div class="input-mapping-profile-dialog__title">
            {{ inputMappingProfileDialogMode === 'new' ? t('InputMapping.SaveNewProfile', '保存新增方案') : t('InputMapping.EditProfileInfo', '编辑方案信息') }}
          </div>
          <button type="button" class="input-mapping-profile-dialog__close" @click="closeInputMappingProfileDialog">
            <svg viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M4 4L12 12M12 4L4 12" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </button>
        </div>
        <div class="input-mapping-profile-dialog__body">
          <label>
            <span>{{ t('InputMapping.ProfileName', '名称') }}</span>
            <input v-model="inputMappingProfileForm.name" type="text" maxlength="40" :placeholder="t('InputMapping.ProfileNamePlaceholder', '例如：和平精英三指方案')" />
          </label>
          <label>
            <span>{{ t('InputMapping.Author', '作者') }}</span>
            <input v-model="inputMappingProfileForm.author" type="text" maxlength="32" :placeholder="t('InputMapping.AuthorPlaceholder', '可选')" />
          </label>
          <label>
            <span>{{ t('InputMapping.PackageName', '包名') }}</span>
            <input v-model="inputMappingProfileForm.packageName" type="text" maxlength="120" :placeholder="t('InputMapping.PackageNamePlaceholder', '自动获取当前应用包名，可手动调整')" />
          </label>
          <label>
            <span>{{ t('Common.Description', '说明') }}</span>
            <textarea v-model="inputMappingProfileForm.description" maxlength="160" rows="3" :placeholder="t('InputMapping.DescriptionPlaceholder', '可选')" />
          </label>
        </div>
        <div class="input-mapping-profile-dialog__footer">
          <button type="button" class="input-mapping-profile-dialog__btn" @click="closeInputMappingProfileDialog">{{ t('Common.Cancel', '取消') }}</button>
          <button type="button" class="input-mapping-profile-dialog__btn input-mapping-profile-dialog__btn--primary" @click="submitInputMappingProfileDialog">
            {{ t('Common.Save', '保存') }}
          </button>
        </div>
      </div>
    </div>

    <div
      v-if="hasCastTabs"
      class="floating-menu"
      :class="[
        `dock-${dockedEdge}`,
        {
          expanded: isMenuExpanded,
          'is-docked': isDocked,
          'is-dragging': isMenuDragActive,
          'layout-horizontal': isHorizontalLayout,
          'layout-vertical': !isHorizontalLayout
        }
      ]"
      :style="menuStyle"
      @pointerenter="handleMenuPointerEnter"
      @pointerleave="handleMenuPointerLeave"
    >
      <button type="button" class="menu-toggle" @pointerdown.stop="startMenuDrag" @click.stop="toggleMenu">
        <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M5 7H19M5 12H19M5 17H19" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
        </svg>
      </button>

      <div class="status-indicator">
        <div class="dot" :class="statusDotClass"></div>
      </div>

      <div v-if="isMenuExpanded" class="menu-items">
        <button
          v-for="item in activeFloatingMenuItems"
          :key="item.id"
          type="button"
          class="menu-item"
          :class="{ 'menu-item--danger': item.danger, 'menu-item--disabled': item.disabled }"
          :disabled="item.disabled"
          :title="item.title"
          @click="item.action"
        >
          <component :is="item.iconComponent" />
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  ChevronLeft20Regular,
  ArrowHookUpLeft20Regular,
  Home20Regular,
  List20Regular,
  AppRecent20Regular,
  Power20Regular,
  FullScreenMaximize20Regular,
  Speaker020Regular,
  SpeakerMute20Regular,
  Speaker220Regular,
  ArrowExpand24Regular,
  Phone20Regular,
  Clipboard20Regular,
  DismissCircle20Regular,
  Edit20Regular,
  Eye20Regular,
  EyeOff20Regular,
  Pause20Regular,
  Play20Regular,
  Save20Regular,
  CursorClick24Regular,
  TapDouble24Regular,
  SwipeRight24Regular,
  Apps24Regular,
  Target24Regular,
  EyeTracking24Regular,
  Flash24Regular
} from '@vicons/fluent';
import { computed, nextTick, onActivated, onDeactivated, onMounted, onUnmounted, reactive, ref, watch } from 'vue';
import { useI18n } from '../composables/useI18n';
import { useAppSettings } from '../services/appSettings';
import { getAccessToken, useAuth } from '../services/auth';
import { useDialog } from '../services/dialog';
import { useNotification } from '../services/notification';
import { loadLocalWebRtcOverrideConfig, loadLocalWebRtcOverrideEnabled, toRtcConfiguration } from '../services/webrtcSettings';
import { apiFetch } from '../utils/api';
import WorkspaceTabs from '../components/WorkspaceTabs.vue';
import {
  clearPendingReconnect as clearPendingReconnectTimer,
  clearPendingStartConnection as clearPendingStartConnectionTimer,
  clearStartConnectionState as resetStartConnectionState,
  createCastConnectionSchedulerState,
  disableAutoReconnect as disableAutoReconnectFlow,
  enableAutoReconnect as enableAutoReconnectFlow,
  scheduleReconnect as scheduleReconnectFlow,
  scheduleStartConnection as scheduleStartConnectionFlow
} from '../features/screencast/connectionScheduler';
import {
  useVideoStreamHealth,
  type VideoStreamStallDetails
} from '../features/screencast/useVideoStreamHealth';
import { decideVideoRecovery, type AgentVideoHealthSnapshot, type UnifiedVideoRecoveryDecision } from '../features/screencast/videoRecoveryDecision';
import { useScreencastMediaTracks } from '../features/screencast/useScreencastMediaTracks';
import { useScrcpyControlChannels } from '../features/screencast/useScrcpyControlChannels';
import { useCastDeviceContext } from '../features/screencast/useCastDeviceContext';
import { useCastTabs } from '../features/screencast/useCastTabs';
import { useCastSessionPersistence } from '../features/screencast/useCastSessionPersistence';
import { wireBackgroundPersistedConnectionHandlers } from '../features/screencast/persistedConnectionTracks';
import {
  SCRCPY_ACTION_DOWN,
  SCRCPY_ACTION_MOVE,
  SCRCPY_ACTION_UP,
  SCRCPY_MSG_INJECT_TOUCH_EVENT,
  SCRCPY_MSG_RESIZE_DISPLAY,
  buildInjectKeycodeMessage,
  buildResizeDisplayMessage,
  buildScreenPowerMessage,
  mapAndroidCommandToKeycode,
  mapBrowserCodeToAndroidKeyCode,
  mapKeyboardEventToAndroidKeyEvent
} from '../features/screencast/scrcpyControlProtocol';
import {
  getPointerRatios as getPointerRatiosFromViewport,
  getVideoViewport as resolveVideoViewport
} from '../features/screencast/videoViewport';
import { useFloatingMenu } from '../features/screencast/useFloatingMenu';
import { useScreencastFloatingActions } from '../features/screencast/useScreencastFloatingActions';
import { createFullWorkbenchFloatingActionModules } from '../features/screencast/screencastFloatingActionModules';
import ScreencastStage from '../features/screencast/ScreencastStage.vue';
import { createScreencastSessionRuntimeState, useScreencastSession } from '../features/screencast/useScreencastSession';
import { useScreencastNegotiation } from '../features/screencast/useScreencastNegotiation';
import { useScreencastSignalingReattach } from '../features/screencast/useScreencastSignalingReattach';
import { createVideoRecoveryScope } from '../features/screencast/videoRecoveryScope';
import { buildSignalTicketRequestBody, buildSignalWebSocketBaseUrl as buildSignalWebSocketBaseUrlFromLocation } from '../features/screencast/screencastSignaling';
import { wireScreencastSignalingSocket } from '../features/screencast/screencastSignalingSocket';
import { wireScreencastPeerConnection } from '../features/screencast/screencastPeerConnection';
import { createScreencastPeerOfferSession } from '../features/screencast/screencastPeerOffer';
import { useRemoteClipboard } from '../features/screencast/useRemoteClipboard';
import { useTouchPointerInput } from '../features/screencast/useTouchPointerInput';
import { createInputMappingTouchBridge } from '../features/screencast/inputMappingTouchBridge';
import { useInputMappingRuntimeController } from '../features/inputMapping/useInputMappingRuntimeController';
import { setInputMappingTabState } from '../features/inputMapping/inputMappingTabState';
import { useInputMappingEditorState } from '../features/inputMapping/useInputMappingEditorState';
import {
  createInputMappingBindingAtPoint,
  getInputMappingTriggerText
} from '../features/inputMapping/inputMappingEditorBindings';
import { useInputMappingStickerLayout } from '../features/inputMapping/useInputMappingStickerLayout';
import { formatInputMappingKeyboardCode } from '../features/inputMapping/inputMappingStickers';
import {
  createEmptyInputMappingProfile,
  type InputMappingProfile,
  type NormalizedPoint
} from '../features/inputMapping/inputMappingSchema';
import type { InputMappingStickerItem } from '../features/inputMapping/inputMappingStickers';
import type { CastTab } from '../types/screencast';
import { normalizeDeviceId, normalizePackageName } from '../lib/input/normalize';
import {
  SCRCPY_HID_MOUSE_ID,
  SCRCPY_MSG_UHID_INPUT
} from '../lib/input/hidProtocol';
import { createHidSession } from '../lib/input/hidSession';
import { createLatestRequestController } from '../lib/async/latestRequest';
import { isAbortError } from '../lib/async/abort';

declare global {
  interface Window {
    __aylinkPersistedCastFrameImages?: Record<string, string>;
  }
}
interface ScreencastStageRefs {
  stageElement: HTMLDivElement | null;
  videoElement: HTMLVideoElement | null;
  audioElement: HTMLAudioElement | null;
  lastFrameOverlayElement: HTMLImageElement | null;
}

defineOptions({ name: 'ScreenCastView' });

const CAST_MENU_PLACEMENT_STORAGE_KEY = 'aylink_cast_menu_placement';

const POINTER_MOVE_BUFFER_LIMIT = 64 * 1024;

const CONTROL_CHANNEL_BUFFER_LIMIT = 256 * 1024;

const CONTROL_CHANNEL_STALL_TIMEOUT_MS = 3000;

const MOUSE_COMPAT_SUPPRESSION_MS = 900;

const POINTER_MOVE_SAMPLE_INTERVAL_MS = 1000 / 120;

const POINTER_MOVE_SAMPLE_INTERVAL_60HZ_MS = 1000 / 60;

const POINTER_MOVE_SAMPLE_INTERVAL_30HZ_MS = 1000 / 30;

const WEAK_NETWORK_POINTER_MOVE_BUFFER_LIMIT = Math.floor(POINTER_MOVE_BUFFER_LIMIT * 0.5);

const POINTER_MOVE_BUFFER_PRESSURE_MEDIUM_RATIO = 0.35;

const POINTER_MOVE_BUFFER_PRESSURE_HIGH_RATIO = 0.75;

const SIGNALING_STABLE_DETACH_MS = 20000;

const PERSISTED_DISCONNECTED_GRACE_MS = 12000;

const VIDEO_RECOVERY_TIMEOUT_MS = 8000;

const VIDEO_STREAM_STALL_THRESHOLD_MS = 3000;

const VIDEO_STREAM_WATCHDOG_INTERVAL_MS = 1000;

const VIDEO_STREAM_DIAGNOSTIC_INTERVAL_MS = 5000;

const VIDEO_STREAM_STALL_CONFIRMATION_COUNT = 2;

const VIDEO_STREAM_STALL_RECOVERY_OBSERVATION_MS = 3000;

const VIDEO_STREAM_STALL_RECOVERY_COOLDOWN_MS = 10000;

const DEFAULT_AUTO_NEW_DISPLAY_DPI = 160;

const MIN_NEW_DISPLAY_DPI = 72;

const MAX_NEW_DISPLAY_DPI = 960;

const MIN_NEW_DISPLAY_DIMENSION = 240;

const MAX_NEW_DISPLAY_LONG_EDGE = 1920;

const MENU_MARGIN = 20;

const MENU_BUTTON_SIZE = 48;

const MENU_ITEM_SIZE = 38;

const MENU_ITEM_GAP = 6;

const getMenuExpandedLength = (itemCount: number) =>
  MENU_BUTTON_SIZE + 6 + (itemCount * MENU_ITEM_SIZE) + (Math.max(0, itemCount - 1) * MENU_ITEM_GAP) + 12;

const MENU_EXPAND_DIRECTION_SWITCH_RATIO = 0.75;

const MENU_DRAG_THRESHOLD_PX = 4;

const CLIPBOARD_WINDOW_MARGIN = 16;

const CLIPBOARD_WINDOW_DEFAULT_WIDTH = 380;

const CLIPBOARD_WINDOW_DEFAULT_HEIGHT = 220;

const { t } = useI18n();
const dialogService = useDialog();
const notifications = useNotification();

const {
  activeCastSessionCount,
  adaptivePointerSampling,
  backgroundMute,
  newDisplayDpiMode,
  newDisplayDpiValue,
  pointerSamplingRateHz,
  weakNetworkMode,
  debugMode
} = useAppSettings();

const auth = useAuth();

const localWebRtcScope = computed(() => String(auth.currentUser.value?.Id ?? 'anonymous'));

const shellElement = ref<HTMLDivElement | null>(null);

const deviceId = ref('');

const appPackageName = ref('');

const appDisplayName = ref('');

const selectedDeviceName = ref(t('Screencast.DefaultTabTitle', '设备投屏'));

const isNewDisplayMode = ref(false);

const isFlexDisplayEnabled = ref(false);

const isHidKeyboardEnabled = ref(false);

const isHidMouseEnabled = ref(false);

const isMouseLocked = ref(false);

const videoElement = ref<HTMLVideoElement | null>(null);

const lastFrameOverlayElement = ref<HTMLImageElement | null>(null);

const audioElement = ref<HTMLAudioElement | null>(null);

const videoContainer = ref<HTMLDivElement | null>(null);

const syncScreencastStageRefs = (refs: ScreencastStageRefs) => {
  videoContainer.value = refs.stageElement;
  videoElement.value = refs.videoElement;
  // 静音视频允许自动播放 音频仍由独立的音频元素控制
  // 并遵循浏览器的用户手势限制
  if (videoElement.value) {
    videoElement.value.muted = true;
  }
  audioElement.value = refs.audioElement;
  lastFrameOverlayElement.value = refs.lastFrameOverlayElement;
};

let isPageEventListenersAttached = false;

let attachedVideoElement: HTMLVideoElement | null = null;
const rtcConfigRequest = createLatestRequestController();

const isConnected = ref(false);

const isConnecting = ref(false);

const status = ref(t('Screencast.StatusDisconnected', '未连接'));

const isVideoStatsOverlayVisible = ref(false);

const lastFrameOverlayUrl = ref('');

const shouldShowLastFrameOverlay = ref(false);

const shouldFillVideoFrame = ref(false);

const getTargetDisplayAspectSize = () => {
  const rect = getDisplayStageRect();
  if (rect && rect.width > 0 && rect.height > 0) {
    return {
      width: Math.round(rect.width),
      height: Math.round(rect.height)
    };
  }

  return {
    width: Math.max(1, window.innerWidth),
    height: Math.max(1, window.innerHeight)
  };
};

const getVideoFrameAspectSize = () => {
  if (lastVideoFrameSize.width > 0 && lastVideoFrameSize.height > 0) {
    return {
      width: lastVideoFrameSize.width,
      height: lastVideoFrameSize.height
    };
  }

  return null;
};

const isOrientationConsistentForFill = computed(() => {
  const target = getTargetDisplayAspectSize();
  const frame = getVideoFrameAspectSize();
  if (!frame) {
    return false;
  }

  const isTargetLandscape = target.width >= target.height;
  const isFrameLandscape = frame.width >= frame.height;
  return isTargetLandscape === isFrameLandscape;
});

const effectiveFillMode = computed(() => {
  if (shouldFillVideoFrame.value) {
    return true;
  }

  if (!canUseFlexDisplay.value) {
    return false;
  }

  return isOrientationConsistentForFill.value;
});

const remoteClipboard = useRemoteClipboard({
  margin: CLIPBOARD_WINDOW_MARGIN,
  defaultWidth: CLIPBOARD_WINDOW_DEFAULT_WIDTH,
  defaultHeight: CLIPBOARD_WINDOW_DEFAULT_HEIGHT,
  getDeviceId: () => deviceId.value,
  getStageBounds: () => getStageBounds(),
  t
});

const {
  isClipboardWindowVisible,
  clipboardText,
  clipboardStatusText,
  isClipboardLoading,
  isClipboardSaving,
  clipboardWindowX,
  clipboardWindowY,
  clipboardWindowStyle,
  clampClipboardWindowToStage,
  readClipboard,
  syncClipboard,
  pasteClipboard,
  closeClipboardWindow,
  toggleClipboardWindow,
  startClipboardDrag,
  handleWindowPointerMove: handleClipboardWindowPointerMove,
  finishClipboardDrag,
  cancelClipboardDrag
} = remoteClipboard;

const floatingMenuLayout = reactive({
  margin: MENU_MARGIN,
  buttonSize: MENU_BUTTON_SIZE,
  expandedLength: getMenuExpandedLength(6),
  expandDirectionSwitchRatio: MENU_EXPAND_DIRECTION_SWITCH_RATIO
});

const floatingMenu = useFloatingMenu({
  storageKey: CAST_MENU_PLACEMENT_STORAGE_KEY,
  layout: floatingMenuLayout,
  dragThresholdPx: MENU_DRAG_THRESHOLD_PX,
  dockSnapDistancePx: 64,
  getStageBounds: () => getStageBounds()
});

const {
  isMenuExpanded,
  isDocked,
  isMenuDragActive,
  dockedEdge,
  isHorizontalLayout,
  menuStyle,
  loadPersistedMenuPlacement,
  initializeMenuPosition,
  ensureMenuInsideStage,
  handleMenuPointerEnter,
  handleMenuPointerLeave,
  finishMenuDrag,
  cancelMenuDrag,
  startMenuDrag,
  handleWindowPointerMove: handleMenuWindowPointerMove,
  toggleMenu
} = floatingMenu;

const sessionRuntime = createScreencastSessionRuntimeState();
const videoRecoveryScope = createVideoRecoveryScope();

let activeMousePointerId: number | null = null;

let lastVideoFrameSize = { width: 0, height: 0 };

const connectionSchedulerState = createCastConnectionSchedulerState();

const videoStreamHealth = useVideoStreamHealth({
  onRenderedFrame: () => clearPendingVideoStreamStallObservation(),
  onPlaybackInterrupted: () => handlePlaybackInterrupted(),
  stableDetachMs: SIGNALING_STABLE_DETACH_MS,
  stallThresholdMs: VIDEO_STREAM_STALL_THRESHOLD_MS,
  watchdogIntervalMs: VIDEO_STREAM_WATCHDOG_INTERVAL_MS,
  diagnosticIntervalMs: VIDEO_STREAM_DIAGNOSTIC_INTERVAL_MS,
  stallConfirmationCount: VIDEO_STREAM_STALL_CONFIRMATION_COUNT,
  getActiveConnectionId: () => sessionRuntime.activeConnectionId,
  isAutoReconnectSuppressed: () => connectionSchedulerState.suppressAutoReconnect,
  isScreencastVisible: () => document.visibilityState === 'visible' && route.name === 'screencast',
  getPeerConnection: () => sessionRuntime.peerConnection,
  getSignalingSocket: () => sessionRuntime.ws,
  getVideoTrack: () => sessionRuntime.remoteTracks.get('video'),
  hasVideoTrack: () => sessionRuntime.remoteTracks.has('video'),
  hasVideoSource: () => !!videoElement.value?.srcObject,
  getVideoElement: () => videoElement.value,
  syncVideoFrameSize: () => syncVideoFrameSize(),
  getDeviceId: () => deviceId.value,
  getTabKey: () => activeTabKey.value,
  onVideoStreamStalledConfirmed: (details) => {
    handleConfirmedVideoStreamStall(details);
  }
});

const toggleVideoStatsOverlay = () => {
  if (!debugMode.value) {
    isVideoStatsOverlayVisible.value = false;
    return;
  }
  isVideoStatsOverlayVisible.value = !isVideoStatsOverlayVisible.value;
  if (isVideoStatsOverlayVisible.value) {
    void videoStreamHealth.refreshDebugStatsSnapshot();
  }
};

const formatDebugValue = (value: string | number | boolean | null | undefined) => {
  if (value === null || value === undefined || value === '') {
    return '-';
  }
  return String(value);
};

const formatDebugNumber = (value: number | null | undefined) => {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return '-';
  }
  return String(Math.round(value));
};

const formatDebugTime = (value: number | null | undefined) => {
  if (typeof value !== 'number' || value <= 0) {
    return '-';
  }
  return new Date(value).toLocaleTimeString();
};

const videoDebugStatsRows = computed(() => {
  const snapshot = videoStreamHealth.debugStatsSnapshot.value;
  const video = videoElement.value;
  const inbound = snapshot.inboundVideoStats;
  const playback = snapshot.playback;
  return [
    { label: '连接状态', value: formatDebugValue(snapshot.peerConnectionState) },
    { label: '流状态', value: formatDebugValue(snapshot.state) },
    { label: '信令连接', value: snapshot.signalingAttached ? 'attached' : 'detached' },
    { label: '分辨率', value: video?.videoWidth && video?.videoHeight ? `${video.videoWidth} × ${video.videoHeight}` : '-' },
    { label: 'ReadyState', value: formatDebugValue(playback.readyState) },
    { label: 'CurrentTime', value: typeof playback.currentTime === 'number' ? playback.currentTime.toFixed(2) : '-' },
    { label: '渲染帧年龄', value: typeof playback.renderedFrameAgeMs === 'number' ? `${Math.round(playback.renderedFrameAgeMs)} ms` : '-' },
    { label: '统一状态', value: formatDebugValue(snapshot.unifiedState) },
    { label: '健康来源', value: formatDebugValue(snapshot.unifiedOrigin) },
    { label: '恢复动作', value: formatDebugValue(snapshot.recoveryAction) },
    { label: '恢复原因', value: formatDebugValue(snapshot.recoveryReason) },
    { label: 'RTP Packets', value: formatDebugNumber(inbound?.packetsReceived) },
    { label: 'RTP Bytes', value: formatDebugNumber(inbound?.bytesReceived) },
    { label: 'Frames Decoded', value: formatDebugNumber(inbound?.framesDecoded) },
    { label: 'Frames Dropped', value: formatDebugNumber(inbound?.framesDropped) },
    { label: '更新时间', value: formatDebugTime(snapshot.capturedAt) }
  ];
});

const mediaTracks = useScreencastMediaTracks({
  remoteTracks: sessionRuntime.remoteTracks,
  getVideoStream: () => sessionRuntime.remoteVideoStream,
  setVideoStream: (stream) => {
    sessionRuntime.remoteVideoStream = stream;
  },
  getAudioStream: () => sessionRuntime.remoteAudioStream,
  setAudioStream: (stream) => {
    sessionRuntime.remoteAudioStream = stream;
  },
  getVideoElement: () => videoElement.value,
  getAudioElement: () => audioElement.value,
  getPersistentAudioElement: () => getPersistentAudioElement(),
  getConnectionId: () => sessionRuntime.activeConnectionId,
  shouldReconnectOnVideoEnded: () => !connectionSchedulerState.suppressAutoReconnect,
  getDeviceId: () => deviceId.value,
  getTabKey: () => activeTabKey.value,
  getWebSocketReadyState: () => sessionRuntime.ws?.readyState ?? null,
  getPeerConnectionState: () => sessionRuntime.peerConnection?.connectionState ?? null,
  onVideoTrackBound: (connectionId) => {
    startVideoFrameMonitor(connectionId);
    clearPendingVideoRecovery();
    scheduleSignalingDetach(connectionId);
  },
  onAudioTrackBound: () => {
    syncBackgroundMuteState();
  },
  onTrackChanged: () => {
    persistCurrentConnection();
  },
  onVideoTrackEnded: (connectionId) => {
    markActiveVideoStreamUnstable(connectionId, 'remote_video_track_ended');
    stopConnection();
    scheduleReconnect('remote_video_track_ended');
  }
});

const controlChannels = useScrcpyControlChannels({
  controlBufferLimit: CONTROL_CHANNEL_BUFFER_LIMIT,
  controlStallTimeoutMs: CONTROL_CHANNEL_STALL_TIMEOUT_MS,
  pointerMoveBufferLimit: POINTER_MOVE_BUFFER_LIMIT,
  isDroppableControlPayload: (payload) => isDroppableControlPayload(payload),
  onControlChannelChanged: (channel) => {
    sessionRuntime.dataChannel = channel;
  },
  onMetaControlChannelChanged: (channel) => {
    sessionRuntime.metaControlChannel = channel;
  },
  onPointerMoveChannelChanged: (channel) => {
    sessionRuntime.pointerMoveChannel = channel;
  },
  onControlChannelOpen: () => {
    status.value = t('Screencast.StatusControlConnected', '控制通道已连接');
    flushPendingPointerReleases();
    initializeHidDevices();
    sessionRuntime.lastDisplayResizeRequest = null;
    scheduleDisplayResize(0);
  },
  onControlBufferedAmountLow: () => {
    flushPendingPointerReleases();
  },
  onPointerMoveChannelOpen: () => {
    flushPendingPointerMoves();
    flushPendingPointerReleases();
  },
  onPointerMoveBufferedAmountLow: () => {
    flushPendingPointerMoves();
    flushPendingPointerReleases();
  },
  onControlChannelUnhealthy: (reason) => {
    if (connectionSchedulerState.suppressAutoReconnect || !sessionRuntime.peerConnection || sessionRuntime.peerConnection.connectionState === 'closed') {
      return;
    }

    console.warn('[WebRTC] Control channel became unhealthy; rebuilding the screencast connection.', {
      reason,
      deviceId: deviceId.value,
      tabKey: activeTabKey.value
    });
    stopConnection();
    scheduleReconnect(`control_channel_${reason}`);
  },
  onPersistConnection: () => {
    persistCurrentConnection();
  }
});

const touchPointerInput = useTouchPointerInput({
  getVideoElement: () => videoElement.value,
  getPointerRatios: (event) => getPointerRatios(event),
  getPrimaryControlChannel: () => sessionRuntime.dataChannel,
  getPointerMoveSendChannel: () => getPointerMoveSendChannel(),
  getCurrentPointerMoveBufferLimit: () => getCurrentPointerMoveBufferLimit(),
  getCurrentPointerMoveSampleIntervalMs: () => getCurrentPointerMoveSampleIntervalMs(),
  flushPendingPointerControlPayloads: () => flushPendingPointerControlPayloads(),
  enqueuePointerPayloadBuffers: (payloads, onLastSent) => enqueuePointerPayloadBuffers(payloads, onLastSent),
  onPointerMoveSendFailed: (channel) => controlChannels.markPointerMoveChannelUnhealthy(channel),
  mouseCompatSuppressionMs: MOUSE_COMPAT_SUPPRESSION_MS
});

const {
  activePointers,
  pendingPointerReleases,
  queuedPointerReleases,
  bumpPointerGeneration,
  shouldIgnoreCompatMouse,
  sendPointerMessage,
  releasePointer,
  releaseAllPointers: releaseTouchPointers,
  handlePointerDown,
  handlePointerMove,
  handlePointerUp,
  handlePointerCancel,
  handlePointerCaptureLost,
  clearAllPointerState,
  resetAllPointerState,
  stopPointerMoveFlushLoop,
  stopPointerReleaseFlushLoop,
  flushPendingPointerReleases,
  flushPendingPointerMoves
} = touchPointerInput;

const releaseAllPointers = (phase: 'up' | 'cancel' = 'cancel') => {
  releaseTouchPointers(phase);
  activeMousePointerId = null;
};

const isInputMappingEditMode = ref(false);

const getCurrentInputMappingPackageName = () => {
  const routePackageName = typeof route.query.appPackage === 'string' ? route.query.appPackage : '';
  return normalizePackageName(appPackageName.value || activeTab.value?.appPackageName || routePackageName);
};

const inputMappingTouchBridge = createInputMappingTouchBridge({
  getVideoViewport: () => getVideoViewport(),
  sendPointerRatiosCommand: (command) => touchPointerInput.sendPointerRatiosCommand(command)
});

let pendingResumePlaybackTimer: number | null = null;

let pendingDisplayResizeTimer: number | null = null;

let pendingInputMappingAimAreaSaveTimer: number | null = null;

let flexDisplayHeartbeatTimer: number | null = null;

let pendingVideoRecoveryTimer: number | null = null;

let pendingVideoStreamStallObservationTimer: number | null = null;

let pendingIceRestartFallbackTimer: number | null = null;

let hasHandledInitialActivation = false;

let lastVideoStreamStallRecoveryAttemptAt = 0;

let hasUsedInitialConnectionWarmup = false;

let videoContainerResizeObserver: ResizeObserver | null = null;

let hasInitializedFloatingMenuPlacement = false;

let isPageUnloading = false;

const getTabTitle = (tab: CastTab) => {
  const baseTitle = tab.deviceName || t('Screencast.DefaultTabTitle', '设备投屏');
  return tab.appDisplayName ? `${baseTitle} · ${tab.appDisplayName}` : baseTitle;
};

const {
  route,
  router,
  castTabs,
  activeTabKey,
  activeTab,
  hasCastTabs,
  castTabItems,
  isScreencastRouteActive,
  cleanupPersistTabs,
  persistTabs,
  syncRouteToActiveTab,
  upsertTab,
  consumeIncomingTab,
  loadPersistedTabs
} = useCastTabs(getTabTitle);

const getCurrentInputMappingTabKey = () => {
  const routeTabKey = typeof route.query.inputMappingTabKey === 'string'
    ? route.query.inputMappingTabKey
    : '';
  return activeTabKey.value || routeTabKey;
};

const {
  requestWebTicket,
  releaseCastTab,
  releaseWebPage,
  getPersistentAudioElement: getCastAudioElement,
  getPersistentAudioElements,
  setAudioMuted: setCastAudioMuted,
  setViewingTab,
  enforceActiveSessionLimit,
  releaseCastSession,
  refreshCastPage,
  persistCurrentConnection: persistCastConnectionSnapshot,
  clearPersistedConnection: clearPersistedCastConnection,
  getPersistedConnection: getPersistedCastConnection,
  disposePersistedConnection: disposePersistedCastConnection,
  disposeAllPersistedConnections
} = useCastSessionPersistence(() => { disableAutoReconnect(); stopConnection(); });

const clearPersistedConnection = (tabKey = activeTabKey.value) => {
  clearPersistedCastConnection(tabKey);
};

const getPersistedConnection = (tabKey = activeTabKey.value) => {
  return getPersistedCastConnection(tabKey);
};

const disposePersistedConnection = (tabKey: string) => {
  disposePersistedCastConnection(tabKey);
};

const getSessionReleaseTarget = (tabKey = activeTabKey.value) => {
  const persisted = getPersistedConnection(tabKey);
  const tab = castTabs.value.find((item) => item.key === tabKey);
  return {
    deviceId: tab?.deviceId || persisted?.deviceId || deviceId.value,
    sessionId: (tabKey === activeTabKey.value ? sessionRuntime.currentScrcpySessionId : '') || tab?.sessionId || persisted?.sessionId || ''
  };
};

const getRestorableSessionId = (tabKey: string) => {
  return castTabs.value.find((tab) => tab.key === tabKey)?.sessionId ?? '';
};

const setRestorableSessionId = (tabKey: string, sessionId: string) => {
  const tab = castTabs.value.find((item) => item.key === tabKey);
  if (!tab || tab.sessionId === sessionId) {
    return;
  }
  tab.sessionId = sessionId;
  persistTabs();
};

const canUseFlexDisplay = computed(() => isNewDisplayMode.value && isFlexDisplayEnabled.value);

const resolvedNewDisplayDpi = computed(() => {
  if (!isNewDisplayMode.value) {
    return null;
  }

  if (newDisplayDpiMode.value === 'disabled') {
    return null;
  }

  if (newDisplayDpiMode.value === 'custom') {
    return normalizeNewDisplayDpiValue(newDisplayDpiValue.value);
  }

  return detectAutomaticNewDisplayDpi();
});

const statusDotClass = computed(() => ({
  connecting: isConnecting.value,
  connected: isConnected.value
}));

const getPersistentAudioElement = (tabKey = activeTabKey.value) => getCastAudioElement(tabKey);

const getDefaultRtcConfiguration = (): RTCConfiguration => ({
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
});

const getRtcConfigurationFromSettings = toRtcConfiguration;

const loadRtcConfiguration = async (): Promise<RTCConfiguration> => {
  const { requestId, signal } = rtcConfigRequest.begin();
  const localOverrideEnabled = loadLocalWebRtcOverrideEnabled(localWebRtcScope.value);
  const localOverrideConfig = loadLocalWebRtcOverrideConfig(localWebRtcScope.value);
  if (localOverrideEnabled && localOverrideConfig) {
    rtcConfigRequest.finalize(requestId);
    return getRtcConfigurationFromSettings(localOverrideConfig);
  }

  try {
    const response = await apiFetch('/api/control/webrtc-network', {
      signal,
      timeoutMs: 15000,
    });
    if (!rtcConfigRequest.isLatest(requestId)) {
      return getDefaultRtcConfiguration();
    }
    if (!response.ok) {
      return getDefaultRtcConfiguration();
    }

    return getRtcConfigurationFromSettings(await response.json());
  } catch (error) {
    if (!isAbortError(error)) {
      console.warn('Failed to load WebRTC network settings:', error);
    }
    return getDefaultRtcConfiguration();
  } finally {
    rtcConfigRequest.finalize(requestId);
  }
};

const shouldMuteForBackground = () => backgroundMute.value &&
  (document.visibilityState !== 'visible' || !document.hasFocus());

const applyBackgroundMuteState = (muted: boolean) => {
  if (audioElement.value && audioElement.value.muted !== muted) {
    audioElement.value.muted = muted;
  }

  setCastAudioMuted(muted);
};

const syncBackgroundMuteState = () => {
  applyBackgroundMuteState(shouldMuteForBackground());
};

const getStoredLastFrameUrl = (tabKey = activeTabKey.value) => {
  if (!tabKey) {
    return '';
  }

  return window.__aylinkPersistedCastFrameImages?.[tabKey] ?? '';
};

const storeLastFrameUrl = (url: string, tabKey = activeTabKey.value) => {
  if (!tabKey || !url) {
    return;
  }

  window.__aylinkPersistedCastFrameImages ??= {};
  window.__aylinkPersistedCastFrameImages[tabKey] = url;
};

const showLastFrameOverlayForTab = (tabKey = activeTabKey.value) => {
  const url = getStoredLastFrameUrl(tabKey);
  lastFrameOverlayUrl.value = url;
  shouldShowLastFrameOverlay.value = !!url;
};

const hideLastFrameOverlay = () => {
  shouldShowLastFrameOverlay.value = false;
};

const captureCurrentVideoFrame = (tabKey = activeTabKey.value) => {
  if (!tabKey || !videoElement.value) {
    return;
  }

  const source = videoElement.value;
  const width = source.videoWidth;
  const height = source.videoHeight;
  if (width <= 0 || height <= 0 || source.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
    console.debug('[WebRTC] Skip frame capture:', { tabKey, width, height, readyState: source.readyState });
    return;
  }

  try {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) {
      return;
    }

    context.drawImage(source, 0, 0, width, height);
    storeLastFrameUrl(canvas.toDataURL('image/jpeg', 0.85), tabKey);
    console.debug('[WebRTC] Captured last frame:', { tabKey, width, height });
  } catch (error) {
    console.warn('Failed to capture video frame:', error);
  }
};

const stopVideoFrameCaptureLoop = () => {
  videoStreamHealth.stopVideoFrameCaptureLoop();
};

const resetVideoStreamWatchdogState = () => {
  videoStreamHealth.resetWatchdogState();
};

const stopVideoStreamWatchdog = () => {
  videoStreamHealth.stopWatchdog();
};

const startVideoFrameMonitor = (connectionId: number) => {
  videoStreamHealth.start(connectionId);
};

const getPointerMoveSendChannel = () =>
  controlChannels.getPointerMoveSendChannel();

const getConfiguredPointerMoveSampleIntervalMs = () => {
  if (pointerSamplingRateHz.value === 30) {
    return POINTER_MOVE_SAMPLE_INTERVAL_30HZ_MS;
  }
  if (pointerSamplingRateHz.value === 60) {
    return POINTER_MOVE_SAMPLE_INTERVAL_60HZ_MS;
  }
  return POINTER_MOVE_SAMPLE_INTERVAL_MS;
};

const getPointerMoveBufferedAmount = () => getPointerMoveSendChannel()?.bufferedAmount ?? 0;

const getCurrentPointerMoveBufferLimit = () =>
  weakNetworkMode.value && !adaptivePointerSampling.value
    ? WEAK_NETWORK_POINTER_MOVE_BUFFER_LIMIT
    : POINTER_MOVE_BUFFER_LIMIT;

const getAdaptivePointerMoveSampleIntervalMs = () => {
  const bufferedAmount = getPointerMoveBufferedAmount();
  const bufferLimit = getCurrentPointerMoveBufferLimit();
  if (bufferedAmount >= bufferLimit * POINTER_MOVE_BUFFER_PRESSURE_HIGH_RATIO) {
    return POINTER_MOVE_SAMPLE_INTERVAL_30HZ_MS;
  }
  if (bufferedAmount >= bufferLimit * POINTER_MOVE_BUFFER_PRESSURE_MEDIUM_RATIO) {
    return POINTER_MOVE_SAMPLE_INTERVAL_60HZ_MS;
  }
  return POINTER_MOVE_SAMPLE_INTERVAL_MS;
};

const getCurrentPointerMoveSampleIntervalMs = () => {
  if (adaptivePointerSampling.value) {
    return getAdaptivePointerMoveSampleIntervalMs();
  }

  const configuredInterval = getConfiguredPointerMoveSampleIntervalMs();
  if (!weakNetworkMode.value) {
    return configuredInterval;
  }

  return Math.max(configuredInterval, getAdaptivePointerMoveSampleIntervalMs());
};

const stopPointerControlFlushLoop = () => {
  controlChannels.stopPointerControlFlushLoop();
};

const flushPendingPointerControlPayloads = () => {
  controlChannels.flushPendingPointerControlPayloads();
};

const enqueuePointerPayloadBuffers = (payloads: Uint8Array[], onLastSent?: () => void) => {
  return controlChannels.enqueuePointerPayloadBuffers(payloads, onLastSent);
};

const normalizeNewDisplayDpiValue = (value: number | null | undefined) => {
  const numeric = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(numeric)) {
    return DEFAULT_AUTO_NEW_DISPLAY_DPI;
  }

  return Math.max(MIN_NEW_DISPLAY_DPI, Math.min(MAX_NEW_DISPLAY_DPI, Math.round(numeric)));
};

const detectAutomaticNewDisplayDpi = () => {
  const dpr = window.devicePixelRatio;
  if (!Number.isFinite(dpr) || dpr <= 0) {
    return DEFAULT_AUTO_NEW_DISPLAY_DPI;
  }

  return normalizeNewDisplayDpiValue(dpr * 160);
};

const roundDisplayDimension = (value: number) => {
  const rounded = Math.max(MIN_NEW_DISPLAY_DIMENSION, Math.round(value));
  return rounded % 2 === 0 ? rounded : rounded + 1;
};

const getDisplayStageRect = () => {
  return videoContainer.value?.getBoundingClientRect()
    ?? shellElement.value?.getBoundingClientRect()
    ?? null;
};

const getDisplayAspectSize = () => {
  return getTargetDisplayAspectSize();
};

const buildAdaptiveDisplaySize = () => {
  const aspect = getDisplayAspectSize();
  const rect = getDisplayStageRect();
  const dpr = Number.isFinite(window.devicePixelRatio) && window.devicePixelRatio > 0
    ? Math.min(window.devicePixelRatio, 2)
    : 1;
  const targetLongEdge = rect
    ? Math.min(MAX_NEW_DISPLAY_LONG_EDGE, Math.round(Math.max(rect.width, rect.height) * dpr))
    : MAX_NEW_DISPLAY_LONG_EDGE;
  const baseLongEdge = Math.max(aspect.width, aspect.height, 1);
  const scale = targetLongEdge / baseLongEdge;

  return {
    width: roundDisplayDimension(aspect.width * scale),
    height: roundDisplayDimension(aspect.height * scale)
  };
};

const hasLiveConnection = () => {
  return !!sessionRuntime.peerConnection && sessionRuntime.peerConnection.connectionState !== 'closed';
};

const buildSignalWebSocketBaseUrl = () => {
  return buildSignalWebSocketBaseUrlFromLocation(window.location, {
    overrideUrl: import.meta.env.VITE_SIGNAL_WEBSOCKET_URL
  });
};

const requestSignalTicket = async (existingSessionId = '', requestOptions: { newPeerConnection?: boolean } = {}) => {
  const initialNewDisplaySize = isNewDisplayMode.value ? buildAdaptiveDisplaySize() : null;
  const normalizedDeviceId = normalizeDeviceId(deviceId.value);
  const normalizedAppPackage = normalizePackageName(appPackageName.value);
  if (!normalizedDeviceId) {
    throw new Error('invalid device id for screencast connection');
  }

  const ticketResponse = await requestWebTicket({ ...buildSignalTicketRequestBody({
      deviceId: normalizedDeviceId,
      sessionId: existingSessionId,
      newPeerConnection: requestOptions.newPeerConnection,
      appPackage: normalizedAppPackage,
      appName: appDisplayName.value,
      newDisplay: isNewDisplayMode.value,
      newDisplayWidth: initialNewDisplaySize?.width,
      newDisplayHeight: initialNewDisplaySize?.height,
      newDisplayDpi: resolvedNewDisplayDpi.value ?? undefined
    }) }, activeTabKey.value);

  return {
    normalizedDeviceId,
    ticketResponse
  };
};

const persistCurrentConnection = (
  tabKey = activeTabKey.value,
  options: { wireBackgroundHandlers?: boolean } = {}
) => {
  screencastSession.lifecycle.persist(tabKey, options);
};

const getStageBounds = () => {
  const rect = videoContainer.value?.getBoundingClientRect();
  const shellRect = shellElement.value?.getBoundingClientRect();
  const videoRect = videoElement.value?.getBoundingClientRect();
  const hasUsableVideoRect = !!videoRect && videoRect.width > 0 && videoRect.height > 0 && (videoElement.value?.videoWidth ?? 0) > 0;
  const hasUsableContainerRect = !!rect && rect.width > 0 && rect.height > 0;

  if (hasUsableVideoRect) {
    return {
      width: videoRect!.width,
      height: videoRect!.height,
      offsetLeft: videoRect!.left - (shellRect?.left ?? 0),
      offsetTop: videoRect!.top - (shellRect?.top ?? 0)
    };
  }

  return {
    width: hasUsableContainerRect ? rect.width : window.innerWidth,
    height: hasUsableContainerRect ? rect.height : Math.max(0, window.innerHeight - 46),
    offsetLeft: (hasUsableContainerRect ? rect.left : 0) - (shellRect?.left ?? 0),
    offsetTop: (hasUsableContainerRect ? rect.top : 46) - (shellRect?.top ?? 0)
  };
};

const syncRefsFromActiveTab = () => {
  const previous = castTabs.value.find((item) => sessionRuntime.currentScrcpySessionId
    ? item.sessionId === sessionRuntime.currentScrcpySessionId
    : item.deviceId === deviceId.value && item.appPackageName === appPackageName.value && item.newDisplay === isNewDisplayMode.value);
  setViewingTab(activeTabKey.value);
  if (previous && previous.key !== activeTabKey.value && (sessionRuntime.peerConnection || sessionRuntime.ws || connectionSchedulerState.isStartConnectionInFlight)) {
    disableAutoReconnect();
    screencastSession.lifecycle.stop(true, previous.key);
  }
  const tab = activeTab.value;
  deviceId.value = tab?.deviceId ?? '';
  appPackageName.value = tab?.appPackageName ?? '';
  appDisplayName.value = tab?.appDisplayName ?? '';
  selectedDeviceName.value = tab?.deviceName || t('Screencast.DefaultTabTitle', '设备投屏');
  isNewDisplayMode.value = tab?.newDisplay === true;
};

const {
  refreshDeviceContext,
  cancelDeviceContextRequests
} = useCastDeviceContext({
  deviceId,
  isNewDisplayMode,
  selectedDeviceName,
  getDefaultDeviceName: () => t('Screencast.DefaultTabTitle', '设备投屏'),
  isFlexDisplayEnabled,
  isHidKeyboardEnabled,
  isHidMouseEnabled,
  activeTab,
  upsertTab
});

const handleTabOpened = async () => {
  await refreshDeviceContext();
  if (!screencastSession.lifecycle.restore()) scheduleStartConnection();
  enforceActiveSessionLimit();
};

const setupControlChannel = (channel: RTCDataChannel) => {
  controlChannels.setupControlChannel(channel);
};

const setupMetaControlChannel = (channel: RTCDataChannel) => {
  controlChannels.setupMetaControlChannel(channel);
};

const setupPointerMoveChannel = (channel: RTCDataChannel) => {
  controlChannels.setupPointerMoveChannel(channel);
};

const clearPendingReconnect = () => {
  clearPendingReconnectTimer(connectionSchedulerState);
};

const clearPendingIceRestartFallback = () => {
  if (pendingIceRestartFallbackTimer !== null) {
    window.clearTimeout(pendingIceRestartFallbackTimer);
    pendingIceRestartFallbackTimer = null;
  }
};

const clearPendingVideoRecovery = () => {
  if (pendingVideoRecoveryTimer !== null) {
    window.clearTimeout(pendingVideoRecoveryTimer);
    pendingVideoRecoveryTimer = null;
  }
};

const clearPendingVideoStreamStallObservation = () => {
  videoRecoveryScope.cancel();
  if (pendingVideoStreamStallObservationTimer !== null) {
    window.clearTimeout(pendingVideoStreamStallObservationTimer);
    pendingVideoStreamStallObservationTimer = null;
  }
};

const resetSignalingDetachState = () => {
  videoStreamHealth.resetSignalingDetachState();
};

const markActiveVideoStreamUnstable = (connectionId: number, reason: string) => {
  videoStreamHealth.markUnstable(connectionId, reason);
};

const clearStartConnectionState = () => {
  resetStartConnectionState(connectionSchedulerState);
};

const scheduleReconnect = (reason: string) => {
  scheduleReconnectFlow(reason, {
    state: connectionSchedulerState,
    getActiveTabPresent: () => !!activeTab.value,
    getDeviceId: () => deviceId.value,
    getActiveTabKey: () => activeTabKey.value,
    isConnecting,
    status,
    getReconnectStatusMessage: (attempt) => t('Screencast.StatusReconnectAttempt', '连接中断，正在重连 ({0})...', attempt),
    startConnection: () => {
      void startConnection();
    }
  });
};

const enableAutoReconnect = () => {
  enableAutoReconnectFlow(connectionSchedulerState);
};

const disableAutoReconnect = () => {
  disableAutoReconnectFlow({
    state: connectionSchedulerState,
    clearPendingReconnect,
    clearPendingIceRestartFallback,
    clearPendingVideoRecovery: () => {
      clearPendingVideoRecovery();
      clearPendingVideoStreamStallObservation();
    },
    resetSignalingDetachState,
    onIceRestartReset: () => {
      sessionRuntime.isIceRestartInFlight = false;
    }
  });
};

const scheduleVideoRecovery = (connectionId: number, reason: string, delayMs = VIDEO_RECOVERY_TIMEOUT_MS) => {
  clearPendingVideoRecovery();
  if (connectionSchedulerState.suppressAutoReconnect) {
    return;
  }

  pendingVideoRecoveryTimer = window.setTimeout(() => {
    pendingVideoRecoveryTimer = null;
    if (connectionSchedulerState.suppressAutoReconnect || connectionId !== sessionRuntime.activeConnectionId) {
      return;
    }

    const currentPeerConnection = sessionRuntime.peerConnection;
    const videoTrack = sessionRuntime.remoteTracks.get('video');
    const hasLiveVideo = !!videoTrack && videoTrack.readyState === 'live';
    if (currentPeerConnection?.connectionState === 'connected' && hasLiveVideo) {
      return;
    }

    console.warn('[WebRTC] Video recovery watchdog triggered reconnect.', {
      reason,
      connectionId,
      peerConnectionState: currentPeerConnection?.connectionState ?? null,
      videoTrackState: videoTrack?.readyState ?? null,
      hasAudioTrack: sessionRuntime.remoteTracks.has('audio'),
      deviceId: deviceId.value,
      tabKey: activeTabKey.value
    });
    stopConnection();
    scheduleReconnect(`video_recovery_${reason}`);
  }, delayMs);
};

const scheduleReconnectFallbackAfterIceRestart = (reason: string, delayMs = 8000) => {
  clearPendingIceRestartFallback();
  pendingIceRestartFallbackTimer = window.setTimeout(() => {
    pendingIceRestartFallbackTimer = null;
    if (connectionSchedulerState.suppressAutoReconnect || !activeTab.value || !deviceId.value) {
      return;
    }
    if (isConnected.value) {
      sessionRuntime.isIceRestartInFlight = false;
      return;
    }
    sessionRuntime.isIceRestartInFlight = false;
    stopConnection();
    scheduleReconnect(`ice_restart_timeout_${reason}`);
  }, delayMs);
};

const scheduleSignalingDetach = (connectionId: number) => {
  clearPendingVideoStreamStallObservation();
  videoStreamHealth.scheduleSignalingDetach(connectionId);
};

const fetchAgentVideoHealth = async (): Promise<AgentVideoHealthSnapshot | null> => {
  if (!deviceId.value || !sessionRuntime.currentScrcpySessionId) {
    return null;
  }
  try {
    const response = await apiFetch(`/api/scrcpy-sessions/video-health?deviceId=${encodeURIComponent(deviceId.value)}&sessionId=${encodeURIComponent(sessionRuntime.currentScrcpySessionId)}`, {
      method: 'GET',
      timeoutMs: 2000,
      handleForbidden: false
    });
    if (!response.ok) {
      return null;
    }
    return await response.json() as AgentVideoHealthSnapshot;
  } catch (error) {
    console.warn('[WebRTC] Failed to fetch agent video health snapshot.', error);
    return null;
  }
};

const applyUnifiedVideoRecoveryDecision = async (
  decision: UnifiedVideoRecoveryDecision,
  options: { keyFrameReplayAlreadyRequested?: boolean; isCurrent: () => boolean }
) => {
  if (!options.isCurrent()) return;
  console.warn('[WebRTC] Applying unified video recovery decision.', decision);
  const requestReplayIfNeeded = () => {
    if (options.keyFrameReplayAlreadyRequested) {
      return false;
    }
    return requestVideoKeyFrameReplay(decision.reason);
  };
  switch (decision.action) {
    case 'source_refresh':
      if (requestVideoSourceRefresh(decision.reason)) {
        return;
      }
      requestReplayIfNeeded();
      return;
    case 'keyframe_replay':
      requestReplayIfNeeded();
      return;
    case 'signaling_reattach':
      if (await tryReattachSignaling(decision.reason)) {
        return;
      }
      if (!options.isCurrent()) return;
      requestReplayIfNeeded();
      return;
    case 'renegotiate':
      requestReplayIfNeeded();
      if (await tryVideoRenegotiation(decision.reason)) {
        return;
      }
      return;
    case 'ice_restart':
      if (await tryIceRestart(decision.reason)) {
        return;
      }
      if (!options.isCurrent()) return;
      scheduleReconnect(`unified_recovery_${decision.reason}`);
      return;
    case 'reconnect':
      scheduleReconnect(`unified_recovery_${decision.reason}`);
      return;
    case 'observe':
    default:
      return;
  }
};

const handleConfirmedVideoStreamStall = (details: VideoStreamStallDetails) => {
  if (connectionSchedulerState.suppressAutoReconnect || details.connectionId !== sessionRuntime.activeConnectionId) {
    return;
  }

  const currentPeerConnection = sessionRuntime.peerConnection;
  const currentVideoTrack = sessionRuntime.remoteTracks.get('video');
  if (!currentPeerConnection || currentPeerConnection.connectionState !== 'connected' || !currentVideoTrack || currentVideoTrack.readyState !== 'live') {
    return;
  }

  const recoveryReason = details.status === 'client_decode_stalled_confirmed'
      ? 'client_decode_stalled'
      : details.status === 'client_render_stalled_confirmed'
        ? 'client_render_stalled'
        : 'client_playback_starved';
  const now = Date.now();
  if (pendingVideoStreamStallObservationTimer !== null || now - lastVideoStreamStallRecoveryAttemptAt < VIDEO_STREAM_STALL_RECOVERY_COOLDOWN_MS) {
    return;
  }

  lastVideoStreamStallRecoveryAttemptAt = now;
  const isCurrent = videoRecoveryScope.begin(() => !connectionSchedulerState.suppressAutoReconnect
    && details.connectionId === sessionRuntime.activeConnectionId
    && sessionRuntime.peerConnection === currentPeerConnection
    && sessionRuntime.remoteTracks.get('video') === currentVideoTrack
    && document.visibilityState === 'visible' && route.name === 'screencast');
  if (!isCurrent) return;
  const keyFrameReplayRequested = requestVideoKeyFrameReplay(recoveryReason);
  const signalingAttached = !!sessionRuntime.ws && sessionRuntime.ws.readyState === WebSocket.OPEN;
  void (async () => {
    const agentHealth = await fetchAgentVideoHealth();
    if (!isCurrent()) return;
    const decision = decideVideoRecovery({
      state: details.status,
      reason: recoveryReason,
      signalingAttached,
      peerConnectionState: details.peerConnectionState
    }, agentHealth);
    videoStreamHealth.setUnifiedDecision(decision);
    await applyUnifiedVideoRecoveryDecision(decision, { keyFrameReplayAlreadyRequested: keyFrameReplayRequested, isCurrent });
  })();
  console.info('[WebRTC] Confirmed video stream stall; unified recovery decision requested.', details);

  pendingVideoStreamStallObservationTimer = window.setTimeout(() => {
    pendingVideoStreamStallObservationTimer = null;
    if (!isCurrent()) {
      return;
    }

    const activeVideoTrack = sessionRuntime.remoteTracks.get('video');
    if (!sessionRuntime.peerConnection || sessionRuntime.peerConnection.connectionState !== 'connected' || !activeVideoTrack || activeVideoTrack.readyState !== 'live') {
      return;
    }

    void (async () => {
      const renegotiated = await tryVideoRenegotiation(recoveryReason);
      if (!isCurrent()) return;
      videoRecoveryScope.cancel();
      if (renegotiated) {
        return;
      }

      console.warn('[WebRTC] Video recovery observation window elapsed while browser playback starvation persisted; deferring heavier recovery until a non-destructive signaling reattach path is available.', {
        ...details,
        signalingAttached: !!sessionRuntime.ws && sessionRuntime.ws.readyState === WebSocket.OPEN,
        sessionId: sessionRuntime.currentScrcpySessionId
      });
    })();
  }, VIDEO_STREAM_STALL_RECOVERY_OBSERVATION_MS);
};

const { tryReattachSignaling } = useScreencastSignalingReattach({
  runtime: sessionRuntime,
  isAutoReconnectSuppressed: () => connectionSchedulerState.suppressAutoReconnect,
  getDeviceId: () => deviceId.value,
  getTabKey: () => activeTabKey.value,
  requestSignalTicket: (sessionId) => requestSignalTicket(sessionId),
  buildSignalWebSocketBaseUrl: () => buildSignalWebSocketBaseUrl(),
  wireWebSocketEventHandlers: (connectionId, socket) => wireWebSocketEventHandlers(connectionId, socket),
  onAttached: () => {
    status.value = t('Screencast.StatusConnected', '已连接');
    refreshCastPage();
  },
  persist: () => persistCurrentConnection()
});

const { tryVideoRenegotiation, tryIceRestart } = useScreencastNegotiation({
  runtime: sessionRuntime,
  isAutoReconnectSuppressed: () => connectionSchedulerState.suppressAutoReconnect,
  getDeviceId: () => deviceId.value,
  getTabKey: () => activeTabKey.value,
  onIceRestartStarted: () => {
    isConnecting.value = true;
    isConnected.value = false;
    status.value = t('Screencast.StatusNetworkRecovering', '网络波动，正在尝试恢复连接...');
  },
  scheduleReconnectFallback: scheduleReconnectFallbackAfterIceRestart,
  clearReconnectFallback: () => clearPendingIceRestartFallback()
});

const clearPendingStartConnection = () => {
  clearPendingStartConnectionTimer(connectionSchedulerState);
};

const clearPendingDisplayResize = () => {
  if (pendingDisplayResizeTimer !== null) {
    window.clearTimeout(pendingDisplayResizeTimer);
    pendingDisplayResizeTimer = null;
  }
};

const stopFlexDisplayHeartbeat = () => {
  if (flexDisplayHeartbeatTimer !== null) {
    window.clearInterval(flexDisplayHeartbeatTimer);
    flexDisplayHeartbeatTimer = null;
  }
};

const startFlexDisplayHeartbeat = () => {
  stopFlexDisplayHeartbeat();
  if (!canUseFlexDisplay.value) {
    return;
  }

  flexDisplayHeartbeatTimer = window.setInterval(() => {
    sendDisplayResizeIfNeeded();
  }, 300);
};

const getDisplayResizeSize = () => {
  if (!isNewDisplayMode.value) {
    return null;
  }

  return buildAdaptiveDisplaySize();
};

const sendDisplayResizeIfNeeded = () => {
  if (!canUseFlexDisplay.value || !isConnected.value) {
    return;
  }

  if (!sessionRuntime.dataChannel || sessionRuntime.dataChannel.readyState !== 'open') {
    return;
  }

  const size = getDisplayResizeSize();
  if (!size) {
    return;
  }

  if (sessionRuntime.lastDisplayResizeRequest
    && sessionRuntime.lastDisplayResizeRequest.width === size.width
    && sessionRuntime.lastDisplayResizeRequest.height === size.height) {
    return;
  }

  sendMetaControlMessage(buildResizeDisplayMessage(size.width, size.height));
  sessionRuntime.lastDisplayResizeRequest = size;
};

const scheduleDisplayResize = (delayMs = 120) => {
  clearPendingDisplayResize();
  if (!canUseFlexDisplay.value) {
    return;
  }

  if (delayMs <= 0) {
    sendDisplayResizeIfNeeded();
    return;
  }

  pendingDisplayResizeTimer = window.setTimeout(() => {
    pendingDisplayResizeTimer = null;
    sendDisplayResizeIfNeeded();
  }, delayMs);
};

const scheduleStartConnection = (delayMs = 0) => {
  scheduleStartConnectionFlow(delayMs, {
    state: connectionSchedulerState,
    getDeviceId: () => deviceId.value,
    getActiveTabKey: () => activeTabKey.value,
    hasLiveConnection,
    isConnecting,
    status,
    getPreparingStatusMessage: () => t('Screencast.StatusPreparingSession', '正在准备 WebRTC 会话...'),
    enableAutoReconnect,
    startConnection: () => {
      void startConnection(true);
    }
  });
};

const syncVideoFrameSize = () => {
  if (!videoElement.value) return;

  const width = videoElement.value.videoWidth;
  const height = videoElement.value.videoHeight;
  if (width <= 0 || height <= 0) return;

  if (lastVideoFrameSize.width === width && lastVideoFrameSize.height === height) return;

  lastVideoFrameSize = { width, height };
  if (isConnected.value) {
    status.value = t('Screencast.StatusResolutionUpdated', '画面尺寸已更新: {0}x{1}', width, height);
  }
};

const isDroppableControlPayload = (payload: Uint8Array) => {
  if (payload.length === 0) {
    return false;
  }

  switch (payload[0]) {
    case SCRCPY_MSG_INJECT_TOUCH_EVENT:
      return payload.length > 1 && payload[1] === SCRCPY_ACTION_MOVE;
    case SCRCPY_MSG_UHID_INPUT: {
      if (payload.length < 10) {
        return false;
      }

      const deviceId = (payload[1] << 8) | payload[2];
      if (deviceId !== SCRCPY_HID_MOUSE_ID) {
        return false;
      }

      return payload[6] !== 0 || payload[7] !== 0 || payload[8] !== 0 || payload[9] !== 0;
    }
    case SCRCPY_MSG_RESIZE_DISPLAY:
      return true;
    default:
      return false;
  }
};

const sendBinaryControlMessage = (payload: Uint8Array, channel = sessionRuntime.dataChannel) => {
  controlChannels.sendBinaryControlMessage(payload, channel);
};

const getMetaControlChannel = () => {
  return controlChannels.getMetaControlChannel();
};

const sendMetaControlMessage = (payload: Uint8Array, options?: { requireDedicatedChannel?: boolean }) => {
  controlChannels.sendMetaControlMessage(payload, options);
};

const buildLocalMetaControlMessage = (messageType: number) => {
  const payload = new Uint8Array(2);
  payload[0] = 0xFF;
  payload[1] = Math.max(0, Math.min(0xFF, messageType)) & 0xFF;
  return payload;
};

const requestVideoKeyFrameReplay = (reason: string) => {
  const metaChannel = getMetaControlChannel();
  if (!metaChannel || metaChannel.readyState !== 'open') {
    return false;
  }

  sendMetaControlMessage(buildLocalMetaControlMessage(0x02), { requireDedicatedChannel: true });
  console.info('[WebRTC] Requested cached video key frame replay over meta control channel.', {
    reason,
    deviceId: deviceId.value,
    tabKey: activeTabKey.value,
    sessionId: sessionRuntime.currentScrcpySessionId
  });
  return true;
};

const requestVideoSourceRefresh = (reason: string) => {
  const metaChannel = getMetaControlChannel();
  if (!metaChannel || metaChannel.readyState !== 'open') {
    return false;
  }

  sendMetaControlMessage(buildLocalMetaControlMessage(0x01), { requireDedicatedChannel: true });
  console.warn('[WebRTC] Requested scrcpy video source refresh over meta control channel.', {
    reason,
    deviceId: deviceId.value,
    tabKey: activeTabKey.value,
    sessionId: sessionRuntime.currentScrcpySessionId
  });
  return true;
};

const hidSession = createHidSession({
  getIsKeyboardEnabled: () => isHidKeyboardEnabled.value,
  getIsMouseEnabled: () => isHidMouseEnabled.value,
  sendBinaryControlMessage,
  sendMetaControlMessage,
  getPointerMoveChannel: () => sessionRuntime.pointerMoveChannel,
  getDefaultControlChannel: () => sessionRuntime.dataChannel,
  pointerMoveBufferLimit: POINTER_MOVE_BUFFER_LIMIT
});

const initializeHidDevices = () => {
  hidSession.initializeDevices();
};

const resetHidInputs = () => {
  hidSession.resetInputs();
};

const releaseHidDevices = () => {
  hidSession.releaseDevices();
};

const sendAndroidCommand = (action: string) => {
  const normalized = action.toLowerCase();
  if (normalized === 'screenon' || normalized === 'screenoff') {
    sendBinaryControlMessage(buildScreenPowerMessage(normalized === 'screenon'));
    return;
  }

  const keycode = mapAndroidCommandToKeycode(normalized);
  if (!keycode) {
    return;
  }

  sendBinaryControlMessage(buildInjectKeycodeMessage(SCRCPY_ACTION_DOWN, keycode));
  sendBinaryControlMessage(buildInjectKeycodeMessage(SCRCPY_ACTION_UP, keycode));
};

const sendKeyboardEvent = (phase: 'down' | 'up', event: KeyboardEvent) => {
  if (hidSession.sendKeyboardEvent(phase, event)) {
    return true;
  }

  const { keyCode, metaState } = mapKeyboardEventToAndroidKeyEvent(event);
  if (!keyCode) {
    return false;
  }

  sendBinaryControlMessage(
    buildInjectKeycodeMessage(
      phase === 'down' ? SCRCPY_ACTION_DOWN : SCRCPY_ACTION_UP,
      keyCode,
      phase === 'down' && event.repeat ? 1 : 0,
      metaState
    )
  );
  return true;
};

const sendHidMouseEvent = (payload: { phase: 'down' | 'up' | 'move' | 'wheel'; button?: number; dx?: number; dy?: number; wheelX?: number; wheelY?: number }) => {
  return hidSession.sendMouseEvent(payload);
};

const sendInputMappingHidKeyCommand = (phase: 'down' | 'up', code: string) => {
  if (hidSession.sendKeyboardCode(phase, code)) {
    return true;
  }

  const keyCode = mapBrowserCodeToAndroidKeyCode(code);
  if (!keyCode) {
    return false;
  }

  sendBinaryControlMessage(
    buildInjectKeycodeMessage(
      phase === 'down' ? SCRCPY_ACTION_DOWN : SCRCPY_ACTION_UP,
      keyCode
    )
  );
  return true;
};

const inputMappingController = useInputMappingRuntimeController({
  getRouteQuery: () => route.query,
  getActiveTabKey: getCurrentInputMappingTabKey,
  refreshStickerLayout: () => refreshInputMappingStickerLayout(),
  sendTouchCommand: (command) => inputMappingTouchBridge.sendTouchCommand(command),
  sendHidKeyCommand: (phase, code) => sendInputMappingHidKeyCommand(phase, code),
  sendHidMouseButtonCommand: (phase, button) => sendHidMouseEvent({ phase, button }),
  sendHidMouseWheelCommand: (deltaY) => sendHidMouseEvent({
    phase: 'wheel',
    wheelY: Math.round(deltaY)
  }),
  isPointerLocked: () => document.pointerLockElement === videoElement.value
});

const {
  activeInputMappingProfileName,
  activeInputMappingProfile,
  isInputMappingHintsVisible,
  isInputMappingEnabled,
  isInputMappingPaused,
  release: releaseInputMapping,
  saveActiveProfile: saveRuntimeInputMappingProfile,
  handleKeyboard: handleInputMappingKeyboard,
  handleMouseButton: handleInputMappingMouseButton,
  handleMouseMove: handleInputMappingMouseMove,
  handleMouseWheel: handleInputMappingMouseWheel,
  hasMouseLook: hasInputMappingMouseLook,
  isMouseCaptureToggleKey,
  isHintsToggleKey: isInputMappingHintsToggleKey,
  isPauseToggleKey: isInputMappingPauseToggleKey,
  toggleHints: toggleInputMappingHints,
  togglePaused: toggleInputMappingPaused,
  disableActiveProfile: disableActiveInputMappingProfile,
  loadActiveProfile: loadRuntimeInputMappingProfile,
  clearPointerKeys: clearInputMappingPointerKeys
} = inputMappingController;

const {
  selectedInputMappingStickerId,
  isInputMappingProfileDialogVisible,
  inputMappingProfileDialogMode,
  inputMappingProfileForm,
  inputMappingContextMenu,
  inputMappingCaptureBindingId,
  inputMappingCaptureIgnoreMouseUntil,
  inputMappingCaptureSuppressClickUntil,
  inputMappingStickerDrag,
  inputMappingAimAreaResize,
  inputMappingStickerLayoutRevision,
  inputMappingSwipeRecordingBindingId,
  inputMappingSwipeRecordingPath,
  inputMappingSwipeRecordingStartedAt,
  inputMappingSwipeDrawingBindingId,
  inputMappingSwipeDrawingRestoreMenu,
  inputMappingStickers,
  isNewInputMappingProfileDraft,
  selectedInputMappingSticker,
  selectedInputMappingBinding,
  selectedInputMappingJoystickBindings,
  selectedInputMappingJoystickControlMode,
  selectedInputMappingJoystickSizePercent,
  selectedInputMappingJoystickDirectionBindings,
  selectedInputMappingIsAttackBinding,
  selectedInputMappingCanEditTrigger,
  selectedInputMappingStickerLabelText,
  selectedInputMappingConfigTitle,
  selectedInputMappingRapidTapAction,
  selectedInputMappingPressMode,
  selectedInputMappingSwipeAction,
  selectedInputMappingMouseLookAction,
  selectedInputMappingMouseLookRangePercent,
  isSelectedInputMappingSwipeDrawing,
  inputMappingStickerPaletteItems,
  getJoystickStickerBindingIds,
  findExistingJoystickSticker
} = useInputMappingEditorState({
  activeProfile: activeInputMappingProfile,
  isEditMode: isInputMappingEditMode,
  isNewDraft: () => route.query.inputMappingNew === '1' && isInputMappingEditMode.value && !!activeInputMappingProfile.value,
  icons: {
    click: CursorClick24Regular,
    rapidTap: TapDouble24Regular,
    swipe: SwipeRight24Regular,
    joystick: Apps24Regular,
    aim: Target24Regular,
    look: EyeTracking24Regular,
    fire: Flash24Regular
  }
});

const applyInputMappingProfileToRuntime = (profile: InputMappingProfile) => {
  inputMappingController.executeCommands(inputMappingController.runtime.setProfile(profile));
  activeInputMappingProfileName.value = profile.name;
  isInputMappingPaused.value = false;
  refreshInputMappingStickerLayout();
};

const syncPointerLockState = () => {
  isMouseLocked.value = document.pointerLockElement === videoElement.value;
};

const canUseMouseLock = () => {
  return isHidMouseEnabled.value || hasInputMappingMouseLook();
};

const isInputMappingMouseModeActive = () => {
  return hasInputMappingMouseLook() && document.pointerLockElement === videoElement.value;
};

const requestMouseLock = async () => {
  if (!videoElement.value || !canUseMouseLock()) {
    return;
  }

  try {
    await videoElement.value.requestPointerLock();
  } catch (error) {
    console.warn('Pointer lock request failed:', error);
  } finally {
    syncPointerLockState();
  }
};

const releaseMouseLock = async () => {
  if (document.pointerLockElement) {
    await document.exitPointerLock();
  }
  syncPointerLockState();
};

const toggleMouseLock = async () => {
  if (!canUseMouseLock()) {
    return;
  }

  if (isMouseLocked.value) {
    await releaseMouseLock();
    return;
  }

  await requestMouseLock();
};

const clearPendingResumePlayback = () => {
  if (pendingResumePlaybackTimer !== null) {
    window.clearTimeout(pendingResumePlaybackTimer);
    pendingResumePlaybackTimer = null;
  }
};

const handlePlaybackInterrupted = () => {
  if (document.visibilityState !== 'visible' || route.name !== 'screencast'
    || connectionSchedulerState.suppressAutoReconnect || !hasLiveConnection()
    || !videoElement.value?.srcObject) return;
  clearPendingVideoStreamStallObservation();
  const video = videoElement.value;
  if (video.error) {
    const stream = video.srcObject;
    video.srcObject = null;
    video.srcObject = stream;
  }
  scheduleResumeMediaPlayback(0);
};

const resumeMediaPlayback = async () => {
  const connectionId = sessionRuntime.activeConnectionId;
  const isCurrent = () => connectionId === sessionRuntime.activeConnectionId
    && !connectionSchedulerState.suppressAutoReconnect && route.name === 'screencast'
    && document.visibilityState === 'visible' && hasLiveConnection();
  if (!isCurrent()) return;
  const playTargets = [videoElement.value, ...getPersistentAudioElements()].filter(
    (element): element is HTMLMediaElement => element !== null
  );
  if (playTargets.length === 0) return;

  syncBackgroundMuteState();
  let audioPlaybackBlocked = false;

  for (const element of playTargets) {
    if (!isCurrent()) return;
    if (!element.srcObject || !element.paused) {
      continue;
    }

    if (element === videoElement.value) {
      element.muted = true;
    }

    try {
      await element.play();
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        console.log('Play request aborted due to new load, ignoring.');
        continue;
      }

      if (error instanceof DOMException && error.name === 'NotAllowedError' && element !== videoElement.value) {
        audioPlaybackBlocked = true;
        console.warn('Audio autoplay blocked until the next user interaction.');
        continue;
      }

      console.warn('Media play failed:', error);
    }
  }

  if (!isCurrent()) return;
  status.value = audioPlaybackBlocked
    ? t('Screencast.StatusConnectedResumeAudio', '已连接，点击播放按钮恢复音频')
    : t('Screencast.StatusConnected', '已连接');
};

const scheduleResumeMediaPlayback = (delayMs = 40) => {
  clearPendingResumePlayback();
  pendingResumePlaybackTimer = window.setTimeout(() => {
    pendingResumePlaybackTimer = null;
    void resumeMediaPlayback();
  }, delayMs);
};

const requestFullscreen = async () => {
  const target = shellElement.value ?? videoContainer.value ?? videoElement.value;
  if (!target || document.fullscreenElement === target) return;
  try {
    await target.requestFullscreen();
  } catch (error) {
    console.warn('Fullscreen request failed:', error);
  }
};

const toggleFullscreen = async () => {
  if (document.fullscreenElement) {
    await document.exitFullscreen();
  } else {
    await requestFullscreen();
  }
};

const toggleFillMode = () => {
  if (isFlexDisplayEnabled.value) {
    return;
  }

  shouldFillVideoFrame.value = !shouldFillVideoFrame.value;
  refreshInputMappingStickerLayout();
};

const attachRemoteTrack = async (event: RTCTrackEvent) => {
  await mediaTracks.attachRemoteTrack(event);
  scheduleResumeMediaPlayback();
  syncVideoFrameSize();
};

const cleanupMediaStream = () => {
  stopVideoFrameCaptureLoop();
  stopVideoStreamWatchdog();
  resetVideoStreamWatchdogState();
  clearPendingReconnect();
  clearPendingVideoStreamStallObservation();
  clearPendingResumePlayback();
  lastVideoFrameSize = { width: 0, height: 0 };
  shouldShowLastFrameOverlay.value = false;
  mediaTracks.cleanupMediaElements();
};

const wirePeerConnectionEventHandlers = (connectionId: number, targetPeerConnection: RTCPeerConnection) => {
  if (!targetPeerConnection) return;

  wireScreencastPeerConnection({
    peerConnection: targetPeerConnection,
    getIsCurrentConnection: () => connectionId === sessionRuntime.activeConnectionId && sessionRuntime.peerConnection === targetPeerConnection,
    getSignalSocket: () => sessionRuntime.ws,
    hasVideoTrack: () => sessionRuntime.remoteTracks.has('video'),
    onRemoteTrack: attachRemoteTrack,
    onPeerStateChanged: (connectionState) => {
      status.value = t('Screencast.StatusWebRtcState', 'WebRTC 状态: {0}', connectionState);
      isConnected.value = connectionState === 'connected';
      console.debug('[WebRTC] Peer connection state changed:', connectionState, {
        deviceId: deviceId.value,
        tabKey: activeTabKey.value
      });
    },
    onPeerConnected: () => {
      isConnecting.value = false;
      clearPendingReconnect();
      clearPendingIceRestartFallback();
      sessionRuntime.isIceRestartInFlight = false;
      connectionSchedulerState.reconnectAttempt = 0;
      refreshCastPage();
      startVideoFrameMonitor(connectionId);
      scheduleDisplayResize(150);
      scheduleSignalingDetach(connectionId);
    },
    onPeerConnectedWithoutVideo: () => {
      scheduleVideoRecovery(connectionId, 'peer_connected_without_video');
    },
    onPeerRecoverableFailure: (connectionState) => {
      markActiveVideoStreamUnstable(connectionId, `peer_connection_${connectionState}`);
      isConnecting.value = false;
      void (async () => {
        const restarted = await tryIceRestart(`peer_connection_${connectionState}`);
        if (!restarted) {
          stopConnection();
          scheduleReconnect(`peer_connection_${connectionState}`);
        }
      })();
    },
    onPeerClosed: () => {
      markActiveVideoStreamUnstable(connectionId, 'peer_connection_closed');
      isConnecting.value = false;
      stopConnection();
      scheduleReconnect('peer_connection_closed');
    },
    onPeerStateSettled: () => {
      persistCurrentConnection();
    },
    onIceStateChanged: (currentIceState) => {
      console.debug('[WebRTC] ICE connection state changed:', currentIceState, {
        deviceId: deviceId.value,
        tabKey: activeTabKey.value
      });
    },
    onIceConnected: () => {
      scheduleSignalingDetach(connectionId);
    },
    onIceConnectedWithoutVideo: (currentIceState) => {
      scheduleVideoRecovery(connectionId, `ice_${currentIceState}_without_video`);
    },
    onIceUnstable: (currentIceState) => {
      markActiveVideoStreamUnstable(connectionId, `ice_connection_${currentIceState}`);
    },
    onIceClosed: () => {
      stopConnection();
      scheduleReconnect('ice_connection_closed');
    },
    onDataChannel: (channel) => {
      if (channel.label === 'pointer-move') {
        setupPointerMoveChannel(channel);
      } else {
        setupControlChannel(channel);
      }
    }
  });
};

const wireWebSocketEventHandlers = (connectionId: number, targetSocket: WebSocket) => {
  if (!targetSocket) return;
  const persistedTabKey = activeTabKey.value;

  wireScreencastSignalingSocket({
    connectionId,
    socket: targetSocket,
    getIsCurrentConnection: () => connectionId === sessionRuntime.activeConnectionId && sessionRuntime.ws === targetSocket,
    getPeerConnection: () => sessionRuntime.peerConnection,
    getPendingCandidates: () => sessionRuntime.pendingCandidates,
    setPendingCandidates: (candidates) => {
      sessionRuntime.pendingCandidates = candidates;
    },
    createSessionDescription: (message) => new RTCSessionDescription(message),
    onInvalidSignalError: (message) => {
      status.value = t('Screencast.StatusSignalingClosed', '信令连接已断开');
      isConnecting.value = false;
      console.warn('[WebRTC] Received invalid signaling error payload:', message);
    },
    onSignalError: (message) => {
      status.value = t(
        message.messageKey,
        typeof message.message === 'string' && message.message ? message.message : t('Screencast.StatusSignalingClosed', '信令连接已断开')
      );
      isConnecting.value = false;
      if (message.detail) {
        console.warn('[WebRTC] Signaling error detail:', {
          code: message.code || '',
          messageKey: message.messageKey,
          retryable: message.retryable === true,
          detail: message.detail
        });
      }
    },
    onRemoteAnswerApplied: () => {
      clearPendingIceRestartFallback();
      sessionRuntime.isIceRestartInFlight = false;
      scheduleVideoRecovery(connectionId, 'remote_answer_applied');
      persistCurrentConnection();
    },
    onSocketError: () => {
      status.value = t('Screencast.StatusWebSocketError', 'WebSocket 连接出错');
      isConnecting.value = false;
    },
    onSocketClosed: () => {
      const wasIntentionalDetach = videoStreamHealth.consumeExpectedSignalingClose(connectionId);
      sessionRuntime.ws = null;
      const currentState = sessionRuntime.peerConnection?.connectionState;
      if (currentState === 'connected' || currentState === 'connecting') {
        videoStreamHealth.markSignalingClosedWhileActive(connectionId);
        persistCurrentConnection(persistedTabKey);
        status.value = wasIntentionalDetach
          ? t('Screencast.StatusMediaDirect', '媒体已直连，信令已断开')
          : t('Screencast.StatusSignalingDetached', '信令连接已断开，媒体链路继续运行');
        console.warn('[WebRTC] Signaling websocket closed while peer connection is still active.', {
          deviceId: deviceId.value,
          tabKey: activeTabKey.value,
          peerConnectionState: currentState,
          intentionalDetach: wasIntentionalDetach
        });
        return;
      }

      clearPersistedConnection(persistedTabKey);
      resetSignalingDetachState();
      status.value = t('Screencast.StatusSignalingClosed', '信令连接已断开');
      stopConnection();
      scheduleReconnect('websocket_closed');
    }
  });
};

const startConnection = async (bypassStartGuard = false) => {
  await screencastSession.lifecycle.start(bypassStartGuard);
};

const stopConnection = (
  preserveForBackground = false,
  preserveTabKey = activeTabKey.value
) => {
  screencastSession.lifecycle.stop(preserveForBackground, preserveTabKey);
};

const screencastSession = useScreencastSession({
  state: {
    isConnected,
    isConnecting,
    status,
    videoStream: sessionRuntime.remoteVideoStream,
    audioStream: sessionRuntime.remoteAudioStream
  },
  controls: {
    sendAndroidCommand
  },
  refs: {
    getStageElement: () => videoContainer.value,
    getVideoElement: () => videoElement.value,
    getAudioElement: () => audioElement.value
  },
  runtime: sessionRuntime,
  schedulerState: connectionSchedulerState,
  getActiveTabKey: () => activeTabKey.value,
  getDeviceId: () => deviceId.value,
  getAppPackageName: () => appPackageName.value,
  getAppDisplayName: () => appDisplayName.value,
  getIsNewDisplayMode: () => isNewDisplayMode.value,
  getCurrentStatusText: (key, ...args) => {
    switch (key) {
      case 'connected':
        return t('Screencast.StatusConnected', '已连接');
      case 'disconnected':
        return t('Screencast.StatusDisconnected', '未连接');
      case 'reconnecting':
        return t('Screencast.StatusReconnecting', '正在恢复连接...');
      case 'connectingDevice':
        return t('Screencast.StatusConnectingDevice', '正在连接设备...');
      case 'creatingSession':
        return t('Screencast.StatusCreatingSession', '正在创建 WebRTC 会话...');
      case 'createCredentialFailed':
        return t('Screencast.StatusCreateCredentialFailed', '创建连接凭据失败');
      case 'createOfferFailed':
        return t('Screencast.StatusCreateOfferFailed', '创建 Offer 失败');
      case 'initRetry':
        return t('Screencast.StatusInitRetry', '连接初始化失败，准备重试...');
      case 'webRtcState':
        return t('Screencast.StatusWebRtcState', 'WebRTC 状态: {0}', args[0] ?? '');
      default:
        return '';
    }
  },
  getAccessToken,
  redirectToLogin: () => {
    router.push('/login');
  },
  hasLiveConnection,
  getSessionReleaseTarget,
  getRestorableSessionId,
  setRestorableSessionId,
  releaseCastSession: (targetDeviceId, sessionId) => {
    void releaseCastSession(targetDeviceId, sessionId);
  },
  refreshCastPage,
  disposeAllPersistedConnections,
  getPersistedConnection,
  disposePersistedConnection,
  persistCastConnectionSnapshot,
  clearPersistedConnection,
  wireBackgroundPersistedConnectionHandlers: (snapshot) => {
    wireBackgroundPersistedConnectionHandlers(snapshot, disposePersistedConnection, PERSISTED_DISCONNECTED_GRACE_MS);
  },
  staleDisconnectedGraceMs: PERSISTED_DISCONNECTED_GRACE_MS,
  buildSignalWebSocketBaseUrl,
  requestSignalTicket,
  loadRtcConfiguration,
  createPeerOfferSession: createScreencastPeerOfferSession,
  wirePeerConnectionEventHandlers,
  wireWebSocketEventHandlers,
  setupControlChannel,
  setupMetaControlChannel,
  setupPointerMoveChannel,
  clearStartConnectionState,
  enableAutoReconnect,
  scheduleReconnect,
  resetSignalingDetachState,
  resetVideoStreamWatchdogState,
  stopFlexDisplayHeartbeat,
  stopVideoStreamWatchdog,
  clearPendingDisplayResize,
  releaseInputMapping,
  resetAllPointerState,
  clearAllPointerState,
  clearInputMappingPointerKeys,
  clearPendingPointerControlPayloads: controlChannels.clearPendingPointerControlPayloads,
  stopVideoFrameCaptureLoop,
  stopPointerControlFlushLoop,
  stopPointerReleaseFlushLoop,
  clearPendingIceRestartFallback,
  clearPendingVideoRecovery,
  clearPendingVideoStreamStallObservation,
  clearPendingReconnect,
  clearPendingStartConnection,
  captureCurrentVideoFrame,
  showLastFrameOverlayForTab,
  releaseHidDevices,
  cleanupMediaStream,
  getPersistentAudioElement,
  scheduleResumeMediaPlayback,
  startVideoFrameMonitor
});

const activateTab = async (tabKey: string) => {
  if (tabKey === activeTabKey.value && sessionRuntime.peerConnection) {
    return;
  }

  const tab = castTabs.value.find((item) => item.key === tabKey);
  if (!tab) {
    return;
  }

  const previousTabKey = activeTabKey.value;
  setViewingTab(tab.key);
  if (previousTabKey && previousTabKey !== tab.key) {
    captureCurrentVideoFrame(previousTabKey);
    disableAutoReconnect();
    screencastSession.lifecycle.stop(true, previousTabKey);
  }

  activeTabKey.value = tab.key;
  enforceActiveSessionLimit();
  enableAutoReconnect();
  syncRefsFromActiveTab();
  showLastFrameOverlayForTab(tab.key);
  persistTabs();
  await syncRouteToActiveTab();
  await loadActiveInputMappingProfile();
  await refreshDeviceContext();
  if (screencastSession.lifecycle.restore(tab.key)) {
    return;
  }
  if (deviceId.value) {
    scheduleStartConnection();
  }
};

const closeTab = async (tabKey: string) => {
  const closingActive = tabKey === activeTabKey.value;
  const closingIndex = castTabs.value.findIndex((item) => item.key === tabKey);
  if (closingIndex < 0) {
    return;
  }

  releaseCastTab(tabKey);
  castTabs.value.splice(closingIndex, 1);

  if (!closingActive) {
    disposePersistedConnection(tabKey);
    persistTabs();
    return;
  }

  disableAutoReconnect();
  screencastSession.lifecycle.stop();
  clearPersistedConnection(tabKey);

  const nextTab = castTabs.value[closingIndex] ?? castTabs.value[closingIndex - 1] ?? null;
  setViewingTab(nextTab?.key ?? '');
  activeTabKey.value = nextTab?.key ?? '';
  enableAutoReconnect();
  syncRefsFromActiveTab();
  persistTabs();
  await syncRouteToActiveTab();
  await loadActiveInputMappingProfile();
  if (nextTab) {
    await refreshDeviceContext();
    if (!screencastSession.lifecycle.restore(nextTab.key)) scheduleStartConnection();
  }
};

const getVideoViewport = () => {
  if (shouldShowLastFrameOverlay.value && lastFrameOverlayElement.value) {
    return resolveVideoViewport(lastFrameOverlayElement.value, effectiveFillMode.value);
  }

  return resolveVideoViewport(videoElement.value, effectiveFillMode.value);
};

const {
  refreshInputMappingStickerLayout,
  getInputMappingStickerStyle,
  getInputMappingConfigPanelStyle,
  getInputMappingPaletteStyle,
  getInputMappingPointFromClient,
  getInputMappingSwipePathPolyline
} = useInputMappingStickerLayout({
  layoutRevision: inputMappingStickerLayoutRevision,
  selectedSticker: selectedInputMappingSticker,
  contextMenu: inputMappingContextMenu,
  videoContainer,
  selectedSwipeAction: selectedInputMappingSwipeAction,
  isSelectedSwipeDrawing: isSelectedInputMappingSwipeDrawing,
  swipeRecordingPath: inputMappingSwipeRecordingPath,
  getVideoViewport
});

const saveActiveInputMappingProfile = async () => {
  const profile = activeInputMappingProfile.value;
  if (!profile) {
    return;
  }

  if (isNewInputMappingProfileDraft.value) {
    activeInputMappingProfileName.value = profile.name;
    refreshInputMappingStickerLayout();
    return;
  }

  await saveRuntimeInputMappingProfile();
};

const addInputMappingStickerFromPalette = async (type: string) => {
  const profile = activeInputMappingProfile.value;
  if (!profile) {
    return;
  }

  if (type === 'joystick') {
    const existingJoystickSticker = findExistingJoystickSticker();
    if (existingJoystickSticker) {
      selectedInputMappingStickerId.value = existingJoystickSticker.bindingId;
      closeInputMappingContextMenu();
      return;
    }
  }

  const bindings = createInputMappingBindingAtPoint(type, inputMappingContextMenu.value.point);
  profile.bindings.push(...bindings);
  selectedInputMappingStickerId.value = bindings[0]?.action.type === 'virtualJoystick'
    ? (findExistingJoystickSticker()?.bindingId ?? '')
    : (bindings[0]?.id ?? '');
  closeInputMappingContextMenu();
  await saveActiveInputMappingProfile();
};

const updateSelectedInputMappingBindingSticker = async (patch: { label?: string; labelEnabled?: boolean; keyText?: string }) => {
  const binding = selectedInputMappingBinding.value;
  if (!binding) {
    return;
  }

  const label = patch.label?.slice(0, 5) ?? binding.sticker?.label;
  binding.sticker = {
    ...binding.sticker,
    label,
    labelEnabled: patch.labelEnabled ?? binding.sticker?.labelEnabled,
    keyText: patch.keyText ?? binding.sticker?.keyText ?? getInputMappingTriggerText(binding)
  };
  if (patch.label !== null && patch.label !== undefined) {
    binding.label = label || binding.label;
  }
  await saveActiveInputMappingProfile();
};

const updateSelectedInputMappingLabel = (event: Event) => {
  const value = (event.target as HTMLInputElement | null)?.value ?? '';
  void updateSelectedInputMappingBindingSticker({ label: value });
};

const toggleSelectedInputMappingStickerEnabled = () => {
  const binding = selectedInputMappingBinding.value;
  if (!binding) {
    return;
  }

  void updateSelectedInputMappingBindingSticker({ labelEnabled: binding.sticker?.labelEnabled === false });
};

const stopInputMappingCaptureEvent = (event: Event) => {
  event.preventDefault();
  event.stopPropagation();
  if ('stopImmediatePropagation' in event && typeof event.stopImmediatePropagation === 'function') {
    event.stopImmediatePropagation();
  }
};

const startInputMappingBindingTriggerCapture = (bindingId: string, event?: Event) => {
  if (event) {
    stopInputMappingCaptureEvent(event);
  }
  if (Date.now() < inputMappingCaptureSuppressClickUntil.value) {
    return;
  }
  const profile = activeInputMappingProfile.value;
  const binding = profile?.bindings.find((item) => item.id === bindingId);
  if (!binding || binding.action.type === 'mouseLook') {
    return;
  }

  inputMappingCaptureIgnoreMouseUntil.value = Date.now() + 180;
  inputMappingCaptureBindingId.value = binding.id;
};

const startInputMappingTriggerCapture = (event?: Event) => {
  if (event) {
    stopInputMappingCaptureEvent(event);
  }
  if (Date.now() < inputMappingCaptureSuppressClickUntil.value) {
    return;
  }
  const binding = selectedInputMappingBinding.value;
  if (!binding || !selectedInputMappingCanEditTrigger.value) {
    return;
  }

  startInputMappingBindingTriggerCapture(binding.id);
};

const captureSelectedInputMappingMouseButton = (event: MouseEvent) => {
  if (!inputMappingCaptureBindingId.value) {
    return;
  }

  stopInputMappingCaptureEvent(event);
  if (Date.now() < inputMappingCaptureIgnoreMouseUntil.value) {
    return;
  }

  void applyInputMappingCapturedMouseButton(event);
};

const applyInputMappingCapturedKeyboard = async (event: KeyboardEvent) => {
  const profile = activeInputMappingProfile.value;
  const binding = profile?.bindings.find((item) => item.id === inputMappingCaptureBindingId.value);
  if (!binding) {
    return false;
  }

  binding.trigger = { type: 'keyboard', code: event.code };
  binding.sticker = {
    ...binding.sticker,
    keyText: formatInputMappingKeyboardCode(event.code)
  };
  inputMappingCaptureBindingId.value = '';
  await saveActiveInputMappingProfile();
  return true;
};

const applyInputMappingCapturedMouseButton = async (event: MouseEvent) => {
  const profile = activeInputMappingProfile.value;
  const binding = profile?.bindings.find((item) => item.id === inputMappingCaptureBindingId.value);
  if (!binding) {
    return false;
  }

  binding.trigger = { type: 'mouseButton', button: event.button };
  binding.sticker = {
    ...binding.sticker,
    keyText: event.button === 0 ? '左键' : event.button === 1 ? '中键' : event.button === 2 ? '右键' : `M${event.button}`,
    shape: 'mouse'
  };
  inputMappingCaptureBindingId.value = '';
  inputMappingCaptureIgnoreMouseUntil.value = 0;
  inputMappingCaptureSuppressClickUntil.value = Date.now() + 500;
  await saveActiveInputMappingProfile();
  return true;
};

const deleteSelectedInputMappingBinding = async () => {
  const profile = activeInputMappingProfile.value;
  const binding = selectedInputMappingBinding.value;
  const sticker = selectedInputMappingSticker.value;
  if (!profile || !sticker) {
    return;
  }

  const joystickBindingIds = getJoystickStickerBindingIds(sticker.bindingId);
  if (joystickBindingIds.length > 0) {
    profile.bindings = profile.bindings.filter((item) => !joystickBindingIds.includes(item.id));
  } else if (binding) {
    profile.bindings = profile.bindings.filter((item) => item.id !== binding.id);
  } else {
    return;
  }

  selectedInputMappingStickerId.value = '';
  inputMappingCaptureBindingId.value = '';
  inputMappingCaptureIgnoreMouseUntil.value = 0;
  inputMappingCaptureSuppressClickUntil.value = 0;
  await saveActiveInputMappingProfile();
};

const updateInputMappingStickerPoint = async (bindingId: string, clientX: number, clientY: number) => {
  const point = getInputMappingPointFromClient(clientX, clientY);
  const profile = activeInputMappingProfile.value;
  if (!point || !profile) {
    return;
  }

  if (bindingId.startsWith('joystick:')) {
    const bindingIds = getJoystickStickerBindingIds(bindingId);
    for (const binding of profile.bindings) {
      if (bindingIds.includes(binding.id) && binding.action.type === 'virtualJoystick') {
        binding.action.center = point;
      }
    }
  } else {
    const binding = profile.bindings.find((item) => item.id === bindingId);
    if (!binding) {
      return;
    }
    if (binding.action.type === 'tap' || binding.action.type === 'rapidTap' || binding.action.type === 'hold') {
      binding.action.point = point;
    } else if (binding.action.type === 'swipe') {
      const delta = {
        x: point.x - binding.action.from.x,
        y: point.y - binding.action.from.y
      };
      binding.action.from = {
        x: Math.min(1, Math.max(0, binding.action.from.x + delta.x)),
        y: Math.min(1, Math.max(0, binding.action.from.y + delta.y))
      };
      binding.action.to = {
        x: Math.min(1, Math.max(0, binding.action.to.x + delta.x)),
        y: Math.min(1, Math.max(0, binding.action.to.y + delta.y))
      };
      if (binding.action.path) {
        binding.action.path = binding.action.path.map((pathPoint) => ({
          x: Math.min(1, Math.max(0, pathPoint.x + delta.x)),
          y: Math.min(1, Math.max(0, pathPoint.y + delta.y))
        }));
      }
    } else if (binding.action.type === 'mouseLook') {
      binding.action.touchStart = point;
    }
  }

  await saveActiveInputMappingProfile();
};

const clearPendingInputMappingAimAreaSave = () => {
  if (pendingInputMappingAimAreaSaveTimer === null) {
    return;
  }

  window.clearTimeout(pendingInputMappingAimAreaSaveTimer);
  pendingInputMappingAimAreaSaveTimer = null;
};

const flushInputMappingAimAreaSave = async () => {
  clearPendingInputMappingAimAreaSave();
  await saveActiveInputMappingProfile();
};

const scheduleInputMappingAimAreaSave = () => {
  if (pendingInputMappingAimAreaSaveTimer !== null) {
    return;
  }

  pendingInputMappingAimAreaSaveTimer = window.setTimeout(() => {
    pendingInputMappingAimAreaSaveTimer = null;
    void saveActiveInputMappingProfile();
  }, 120);
};

const updateInputMappingAimAreaRange = (bindingId: string, clientX: number, clientY: number) => {
  const point = getInputMappingPointFromClient(clientX, clientY);
  const profile = activeInputMappingProfile.value;
  const binding = profile?.bindings.find((item) => item.id === bindingId);
  if (!point || binding?.action.type !== 'mouseLook') {
    return;
  }

  binding.action.rangeX = Math.min(0.2, Math.max(0.004, Math.abs(point.x - binding.action.touchStart.x)));
  binding.action.rangeY = Math.min(0.2, Math.max(0.004, Math.abs(point.y - binding.action.touchStart.y)));
  binding.action.maxStep = Math.max(binding.action.rangeX, binding.action.rangeY);
  refreshInputMappingStickerLayout();
  scheduleInputMappingAimAreaSave();
};

const saveInputMappingSwipeRecordingPath = async () => {
  const profile = activeInputMappingProfile.value;
  const binding = profile?.bindings.find((item) => item.id === inputMappingSwipeRecordingBindingId.value);
  if (binding?.action.type !== 'swipe' || inputMappingSwipeRecordingPath.value.length < 2) {
    return;
  }

  const path = inputMappingSwipeRecordingPath.value;
  binding.action.from = path[0];
  binding.action.to = path[path.length - 1];
  binding.action.path = path;
  binding.action.durationMs = Math.max(80, Date.now() - inputMappingSwipeRecordingStartedAt.value);
  await saveActiveInputMappingProfile();
};

const toggleSelectedInputMappingSwipeDrawing = async () => {
  const binding = selectedInputMappingBinding.value;
  if (!binding || binding.action.type !== 'swipe') {
    return;
  }

  if (inputMappingSwipeDrawingBindingId.value === binding.id) {
    await saveInputMappingSwipeRecordingPath();
    inputMappingSwipeDrawingBindingId.value = '';
    inputMappingSwipeRecordingBindingId.value = '';
    inputMappingSwipeRecordingPath.value = [];
    inputMappingSwipeRecordingStartedAt.value = 0;
    inputMappingSwipeDrawingRestoreMenu.value = false;
    return;
  }

  inputMappingSwipeDrawingBindingId.value = binding.id;
  inputMappingSwipeRecordingBindingId.value = '';
  inputMappingSwipeRecordingPath.value = [];
  inputMappingSwipeRecordingStartedAt.value = 0;
  refreshInputMappingStickerLayout();
};

const updateSelectedInputMappingSwipeStraight = () => {
  const action = selectedInputMappingSwipeAction.value;
  if (!action) {
    return;
  }

  action.straight = action.straight !== true;
  void saveActiveInputMappingProfile();
};

const updateSelectedInputMappingSwipeStartHold = (event: Event) => {
  const action = selectedInputMappingSwipeAction.value;
  if (!action) {
    return;
  }

  const value = Number((event.target as HTMLInputElement | null)?.value || 0);
  action.startHoldMs = Math.min(5000, Math.max(0, Math.round(Number.isFinite(value) ? value : 0)));
  void saveActiveInputMappingProfile();
};

const updateSelectedInputMappingRapidTapMode = (event: Event) => {
  const action = selectedInputMappingRapidTapAction.value;
  if (!action) {
    return;
  }

  const value = (event.target as HTMLSelectElement | null)?.value;
  action.mode = value === 'burst' ? 'burst' : 'whileHeld';
  void saveActiveInputMappingProfile();
};

const updateSelectedInputMappingRapidTapCount = (event: Event) => {
  const action = selectedInputMappingRapidTapAction.value;
  if (!action) {
    return;
  }

  const value = Number((event.target as HTMLInputElement | null)?.value || 20);
  const normalized = Math.min(200, Math.max(1, Math.round(Number.isFinite(value) ? value : 20)));
  if (action.mode === 'burst') {
    action.tapCount = normalized;
  } else {
    action.tapsPerSecond = Math.min(60, normalized);
  }
  void saveActiveInputMappingProfile();
};

const updateSelectedInputMappingPressMode = (event: Event) => {
  const binding = selectedInputMappingBinding.value;
  if (!binding || selectedInputMappingIsAttackBinding.value) {
    return;
  }

  const value = (event.target as HTMLSelectElement | null)?.value;
  if (value === 'hold' && binding.action.type === 'tap') {
    binding.action = {
      type: 'hold',
      point: binding.action.point
    };
  } else if (value === 'tap' && binding.action.type === 'hold') {
    binding.action = {
      type: 'tap',
      point: binding.action.point
    };
  }
  void saveActiveInputMappingProfile();
};

const updateSelectedInputMappingJoystickControlMode = (event: Event) => {
  const value = (event.target as HTMLSelectElement | null)?.value;
  const controlMode = value === 'tap' ? 'tap' : 'slide';
  for (const binding of selectedInputMappingJoystickBindings.value) {
    if (binding.action.type === 'virtualJoystick') {
      binding.action.controlMode = controlMode;
    }
  }
  void saveActiveInputMappingProfile();
};

const updateSelectedInputMappingJoystickSize = (event: Event) => {
  const value = Number((event.target as HTMLInputElement | null)?.value || 100);
  const percent = Math.min(200, Math.max(1, Math.round(Number.isFinite(value) ? value : 100)));
  const radius = Math.min(0.2, Math.max(0.004, (0.08 * percent) / 100));
  for (const binding of selectedInputMappingJoystickBindings.value) {
    if (binding.action.type === 'virtualJoystick') {
      binding.action.radius = radius;
    }
  }
  refreshInputMappingStickerLayout();
  void saveActiveInputMappingProfile();
};

const updateSelectedInputMappingMouseLookRange = (axis: 'x' | 'y', event: Event) => {
  const action = selectedInputMappingMouseLookAction.value;
  if (!action) {
    return;
  }

  const value = Number((event.target as HTMLInputElement | null)?.value || 100);
  const percent = Math.min(200, Math.max(1, Math.round(Number.isFinite(value) ? value : 100)));
  const range = Math.min(0.2, Math.max(0.004, (0.08 * percent) / 100));
  if (axis === 'x') {
    action.rangeX = range;
  } else {
    action.rangeY = range;
  }
  action.maxStep = Math.max(action.rangeX ?? action.maxStep ?? 0.08, action.rangeY ?? action.maxStep ?? 0.08);
  refreshInputMappingStickerLayout();
  void saveActiveInputMappingProfile();
};

const closeInputMappingContextMenu = () => {
  inputMappingContextMenu.value.visible = false;
};

const openInputMappingProfileDialog = (mode: 'new' | 'info') => {
  const profile = activeInputMappingProfile.value;
  if (!profile) {
    notifications.show({
      type: 'warning',
      title: t('InputMapping.NoActiveProfile', '没有可编辑的方案'),
      message: t('InputMapping.NoActiveProfileMessage', '请先新建或选择一个按键映射方案。')
    });
    return;
  }

  inputMappingProfileDialogMode.value = mode;
  inputMappingProfileForm.value = {
    name: profile.name || '',
    author: profile.author || '',
    description: profile.description || '',
    packageName: profile.target.packageName || getCurrentInputMappingPackageName()
  };
  isInputMappingProfileDialogVisible.value = true;
};

const closeInputMappingProfileDialog = () => {
  isInputMappingProfileDialogVisible.value = false;
};

const leaveInputMappingEditModeAfterSave = () => {
  if (!isInputMappingEditMode.value) {
    return;
  }

  isInputMappingEditMode.value = false;
  selectedInputMappingStickerId.value = '';
  closeInputMappingContextMenu();
  inputMappingCaptureBindingId.value = '';
  inputMappingCaptureIgnoreMouseUntil.value = 0;
  void router.replace({
    name: 'screencast',
    query: {
      ...route.query,
      inputMappingEdit: undefined,
      inputMappingNew: undefined,
      inputMappingProfileId: undefined
    }
  });
};

const submitInputMappingProfileDialog = async () => {
  const profile = activeInputMappingProfile.value;
  if (!profile) {
    return;
  }

  const name = inputMappingProfileForm.value.name.trim();
  if (!name) {
    notifications.show({
      type: 'warning',
      title: t('InputMapping.ProfileNameRequired', '请填写方案名称'),
      message: t('InputMapping.ProfileNameRequiredMessage', '保存按键映射方案前需要填写名称。')
    });
    return;
  }

  profile.name = name;
  profile.author = inputMappingProfileForm.value.author.trim();
  profile.description = inputMappingProfileForm.value.description.trim();
  profile.target = {
    ...profile.target,
    packageName: normalizePackageName(inputMappingProfileForm.value.packageName)
  };

  try {
    await inputMappingController.profileStore.save(profile);
    setInputMappingTabState(getCurrentInputMappingTabKey(), {
      activeProfileId: profile.id,
      enabled: true
    });
    isInputMappingEnabled.value = true;
    applyInputMappingProfileToRuntime(profile);
    closeInputMappingProfileDialog();
    notifications.show({
      type: 'success',
      title: t('InputMapping.SaveSuccess', '保存成功'),
      message: profile.name
    });
    leaveInputMappingEditModeAfterSave();
  } catch (error) {
    notifications.show({
      type: 'error',
      title: t('InputMapping.SaveFailed', '保存失败'),
      message: error instanceof Error ? error.message : t('InputMapping.SaveFailed', '保存失败')
    });
  }
};

const confirmDiscardNewInputMappingProfile = async () => {
  if (!isNewInputMappingProfileDraft.value) {
    return true;
  }

  return dialogService.confirm(
    t('InputMapping.DiscardNewProfile', '放弃新增方案'),
    t(
      'InputMapping.DiscardNewProfileConfirm',
      '当前新增方案尚未保存，退出编辑将放弃该方案。是否继续？'
    ),
    t('Common.Continue', '继续'),
    t('Common.Cancel', '取消')
  );
};

const saveInputMappingProfileFromEditMenu = async () => {
  if (isNewInputMappingProfileDraft.value) {
    openInputMappingProfileDialog('new');
    return;
  }

  try {
    await saveActiveInputMappingProfile();
    notifications.show({
      type: 'success',
      title: t('InputMapping.SaveSuccess', '保存成功'),
      message: activeInputMappingProfile.value?.name || t('InputMapping.ProfileSaved', '按键映射方案已保存')
    });
    leaveInputMappingEditModeAfterSave();
  } catch (error) {
    notifications.show({
      type: 'error',
      title: t('InputMapping.SaveFailed', '保存失败'),
      message: error instanceof Error ? error.message : t('InputMapping.SaveFailed', '保存失败')
    });
  }
};

const exitInputMappingEditMode = async () => {
  if (!await confirmDiscardNewInputMappingProfile()) {
    return;
  }
  isInputMappingEditMode.value = false;
  selectedInputMappingStickerId.value = '';
  closeInputMappingContextMenu();
  inputMappingCaptureBindingId.value = '';
  inputMappingCaptureIgnoreMouseUntil.value = 0;
  void router.replace({
    name: 'screencast',
    query: {
      ...route.query,
      inputMappingEdit: undefined
    }
  });
};

const backToInputMappingProfiles = async () => {
  if (!await confirmDiscardNewInputMappingProfile()) {
    return;
  }
  const packageName = getCurrentInputMappingPackageName();
  void router.push({
    name: 'input-mapping-profiles',
    query: {
      ...(packageName ? { appPackage: packageName } : {}),
      ...(getCurrentInputMappingTabKey() ? { inputMappingTabKey: getCurrentInputMappingTabKey() } : {})
    }
  });
};

const enterInputMappingEditMode = () => {
  const profileId = activeInputMappingProfile.value?.id;
  if (!profileId) {
    void backToInputMappingProfiles();
    return;
  }

  void router.replace({
    name: 'screencast',
    query: {
      ...route.query,
      inputMappingProfileId: profileId,
      inputMappingEdit: '1'
    }
  });
};

const toggleInputMappingHintsWithNotification = () => {
  toggleInputMappingHints();
  notifications.show({
    type: 'info',
    title: isInputMappingHintsVisible.value
      ? t('InputMapping.HintsEnabled', '按键提示已开启')
      : t('InputMapping.HintsDisabled', '按键提示已关闭'),
    message: activeInputMappingProfile.value?.name || t('InputMapping.InputMapping', '按键映射')
  });
};

const toggleInputMappingPausedWithNotification = () => {
  toggleInputMappingPaused();
  notifications.show({
    type: 'info',
    title: isInputMappingPaused.value
      ? t('InputMapping.Paused', '按键映射已暂停')
      : t('InputMapping.Resumed', '按键映射已恢复'),
    message: activeInputMappingProfile.value?.name || t('InputMapping.InputMapping', '按键映射')
  });
};

const closeInputMappingWithNotification = () => {
  const profileName = activeInputMappingProfile.value?.name || t('InputMapping.InputMapping', '按键映射');
  disableActiveInputMappingProfile();
  void router.replace({
    name: 'screencast',
    query: {
      ...route.query,
      inputMappingProfileId: undefined,
      inputMappingEdit: undefined,
      inputMappingNew: undefined
    }
  });
  notifications.show({
    type: 'info',
    title: t('InputMapping.MappingClosed', '按键映射已关闭'),
    message: profileName
  });
};

const floatingActionIcons = {
  arrowBack: ArrowHookUpLeft20Regular,
  back: ChevronLeft20Regular,
  home: Home20Regular,
  menu: List20Regular,
  recent: AppRecent20Regular,
  fullscreen: FullScreenMaximize20Regular,
  fillDisplay: ArrowExpand24Regular,
  volumeUp: Speaker220Regular,
  volumeDown: Speaker020Regular,
  mute: SpeakerMute20Regular,
  power: Power20Regular,
  phone: Phone20Regular,
  inputMapping: Apps24Regular,
  clipboard: Clipboard20Regular,
  save: Save20Regular,
  edit: Edit20Regular,
  dismiss: DismissCircle20Regular,
  eye: Eye20Regular,
  eyeOff: EyeOff20Regular,
  pause: Pause20Regular,
  play: Play20Regular,
  closeMapping: DismissCircle20Regular,
  debug: Flash24Regular
};

const {
  activeFloatingMenuPage,
  activeFloatingMenuItems,
  activeFloatingMenuItemCount
} = useScreencastFloatingActions({
  isMenuExpanded,
  backToMainIcon: floatingActionIcons.arrowBack,
  ensureMenuInsideStage,
  modules: createFullWorkbenchFloatingActionModules({
    t,
    icons: floatingActionIcons,
    effectiveFillMode,
    isInputMappingEditMode,
    hasActiveInputMappingProfile: computed(() => !!activeInputMappingProfile.value),
    isNewInputMappingProfileDraft,
    isInputMappingHintsVisible,
    isInputMappingEnabled,
    isInputMappingPaused,
    debugModeEnabled: debugMode,
    isVideoStatsOverlayVisible,
    sendAndroidCommand,
    toggleFillMode,
    toggleFullscreen,
    toggleClipboardWindow,
    saveInputMappingProfileFromEditMenu,
    openInputMappingProfileDialog,
    exitInputMappingEditMode,
    backToInputMappingProfiles,
    enterInputMappingEditMode,
    toggleInputMappingHintsWithNotification,
    toggleInputMappingPausedWithNotification,
    closeInputMappingWithNotification,
    toggleVideoStatsOverlay
  })
});

const pushInputMappingSwipeRecordingPoint = (point: NormalizedPoint) => {
  const path = inputMappingSwipeRecordingPath.value;
  const lastPoint = path[path.length - 1];
  if (!lastPoint || Math.hypot(lastPoint.x - point.x, lastPoint.y - point.y) > 0.004) {
    path.push(point);
  }
};

const handleInputMappingSwipeRecordingPointer = async (event: PointerEvent) => {
  if (!inputMappingSwipeRecordingBindingId.value || event.button !== 0 && event.type === 'pointerdown') {
    return false;
  }

  const point = getInputMappingPointFromClient(event.clientX, event.clientY);
  if (!point) {
    return false;
  }

  event.preventDefault();
  event.stopPropagation();
  if (event.type === 'pointerdown') {
    const profile = activeInputMappingProfile.value;
    const binding = profile?.bindings.find((item) => item.id === inputMappingSwipeRecordingBindingId.value);
    inputMappingSwipeRecordingPath.value = binding?.action.type === 'swipe' ? [binding.action.from] : [point];
    inputMappingSwipeRecordingStartedAt.value = Date.now();
    return true;
  }

  if (event.type === 'pointermove') {
    if (inputMappingSwipeRecordingPath.value.length > 0) {
      pushInputMappingSwipeRecordingPoint(point);
    }
    return true;
  }

  if (event.type === 'pointerup' && inputMappingSwipeRecordingPath.value.length > 0) {
    pushInputMappingSwipeRecordingPoint(point);
    const profile = activeInputMappingProfile.value;
    const binding = profile?.bindings.find((item) => item.id === inputMappingSwipeRecordingBindingId.value);
    if (binding?.action.type === 'swipe') {
      const path = inputMappingSwipeRecordingPath.value.length >= 2
        ? inputMappingSwipeRecordingPath.value
        : [];
      if (path.length >= 2) {
        binding.action.from = path[0];
        binding.action.to = path[path.length - 1];
        binding.action.path = path;
        binding.action.durationMs = Math.max(80, Date.now() - inputMappingSwipeRecordingStartedAt.value);
        selectedInputMappingStickerId.value = binding.id;
        await saveActiveInputMappingProfile();
      }
    }
    inputMappingSwipeRecordingBindingId.value = '';
    inputMappingSwipeRecordingStartedAt.value = 0;
    return true;
  }

  return false;
};

const blockInputMappingEditPointer = (event: Event) => {
  if (!isInputMappingEditMode.value) {
    return;
  }

  event.preventDefault();
  event.stopPropagation();
  if (event.type === 'pointerdown' || event.type === 'mousedown') {
    selectedInputMappingStickerId.value = '';
    closeInputMappingContextMenu();
  }
  if (inputMappingCaptureBindingId.value && event instanceof MouseEvent && event.type === 'mousedown') {
    if (Date.now() < inputMappingCaptureIgnoreMouseUntil.value) {
      return;
    }
    void applyInputMappingCapturedMouseButton(event);
  }
};

const handleInputMappingStageContextMenu = (event: MouseEvent) => {
  if (!isInputMappingEditMode.value) {
    return;
  }

  event.preventDefault();
  event.stopPropagation();
  const stageRect = videoContainer.value?.getBoundingClientRect();
  const point = getInputMappingPointFromClient(event.clientX, event.clientY);
  selectedInputMappingStickerId.value = '';
  inputMappingContextMenu.value = {
    visible: true,
    x: event.clientX - (stageRect?.left ?? 0),
    y: event.clientY - (stageRect?.top ?? 0),
    point: point ?? inputMappingContextMenu.value.point
  };
};

const selectInputMappingSticker = (sticker: InputMappingStickerItem) => {
  if (!isInputMappingEditMode.value) {
    return;
  }

  selectedInputMappingStickerId.value = sticker.bindingId;
  closeInputMappingContextMenu();
};

const openInputMappingStickerConfig = (event: MouseEvent, sticker: InputMappingStickerItem) => {
  if (!isInputMappingEditMode.value) {
    return;
  }

  event.preventDefault();
  event.stopPropagation();
  selectedInputMappingStickerId.value = sticker.bindingId;
  closeInputMappingContextMenu();
};

const startInputMappingStickerDrag = (event: PointerEvent, sticker: InputMappingStickerItem) => {
  if (!isInputMappingEditMode.value) {
    return;
  }

  event.preventDefault();
  event.stopPropagation();
  selectedInputMappingStickerId.value = sticker.bindingId;
  if (sticker.bindingId === inputMappingSwipeDrawingBindingId.value) {
    inputMappingSwipeRecordingBindingId.value = sticker.bindingId;
    inputMappingSwipeDrawingRestoreMenu.value = isMenuExpanded.value;
    isMenuExpanded.value = false;
    void handleInputMappingSwipeRecordingPointer(event);
    (event.currentTarget as HTMLElement | null)?.setPointerCapture?.(event.pointerId);
    return;
  }

  inputMappingStickerDrag.value = {
    bindingId: sticker.bindingId,
    offsetX: 0,
    offsetY: 0
  };
  (event.currentTarget as HTMLElement | null)?.setPointerCapture?.(event.pointerId);
};

const startInputMappingAimAreaResize = (event: PointerEvent, sticker: InputMappingStickerItem, signX: -1 | 1, signY: -1 | 1) => {
  if (!isInputMappingEditMode.value || sticker.shape !== 'aimArea') {
    return;
  }

  event.preventDefault();
  event.stopPropagation();
  selectedInputMappingStickerId.value = sticker.bindingId;
  inputMappingAimAreaResize.value = {
    bindingId: sticker.bindingId,
    signX,
    signY
  };
  updateInputMappingAimAreaRange(sticker.bindingId, event.clientX, event.clientY);
  (event.currentTarget as HTMLElement | null)?.setPointerCapture?.(event.pointerId);
};

const moveInputMappingStickerDrag = (event: PointerEvent) => {
  if (inputMappingAimAreaResize.value) {
    event.preventDefault();
    updateInputMappingAimAreaRange(inputMappingAimAreaResize.value.bindingId, event.clientX, event.clientY);
    return;
  }

  if (inputMappingSwipeRecordingBindingId.value) {
    void handleInputMappingSwipeRecordingPointer(event);
    return;
  }

  if (!inputMappingStickerDrag.value) {
    return;
  }

  event.preventDefault();
  void updateInputMappingStickerPoint(inputMappingStickerDrag.value.bindingId, event.clientX, event.clientY);
};

const finishInputMappingStickerDrag = (event: PointerEvent) => {
  if (inputMappingAimAreaResize.value) {
    try {
      (event.currentTarget as HTMLElement | null)?.releasePointerCapture?.(event.pointerId);
    } catch {
      // 退出编辑模式或切换标签页时 忽略释放指针捕获失败的错误
    }
    inputMappingAimAreaResize.value = null;
    void flushInputMappingAimAreaSave();
    return;
  }

  if (inputMappingSwipeRecordingBindingId.value) {
    void handleInputMappingSwipeRecordingPointer(event);
    try {
      (event.currentTarget as HTMLElement | null)?.releasePointerCapture?.(event.pointerId);
    } catch {
      // 退出编辑模式或切换标签页时 忽略释放指针捕获失败的错误
    }
    if (inputMappingSwipeDrawingRestoreMenu.value) {
      inputMappingSwipeDrawingRestoreMenu.value = false;
      void nextTick(() => {
        isMenuExpanded.value = true;
        ensureMenuInsideStage();
      });
    }
    return;
  }

  if (!inputMappingStickerDrag.value) {
    return;
  }

  try {
    (event.currentTarget as HTMLElement | null)?.releasePointerCapture?.(event.pointerId);
  } catch {
    // 退出编辑模式或切换标签页时 忽略释放指针捕获失败的错误
  }
  inputMappingStickerDrag.value = null;
};

const getPointerRatios = (event: PointerEvent) => {
  return getPointerRatiosFromViewport(event, getVideoViewport());
};

const loadActiveInputMappingProfile = async () => {
  isInputMappingEditMode.value = route.query.inputMappingEdit === '1';
  if (route.query.inputMappingNew === '1') {
    const profile = createEmptyInputMappingProfile('');
    profile.target.packageName = getCurrentInputMappingPackageName();
    activeInputMappingProfile.value = profile;
    activeInputMappingProfileName.value = profile.name;
    refreshInputMappingStickerLayout();
    return true;
  }

  return loadRuntimeInputMappingProfile();
};

const handleWindowPointerUp = (event: PointerEvent) => {
  if (finishClipboardDrag()) {
    return;
  }

  if (floatingMenu.getIsDraggingMenu()) {
    finishMenuDrag();
    return;
  }

  releasePointer(event.pointerId, 'up', event);
};

const handleWindowPointerCancel = (event: PointerEvent) => {
  cancelClipboardDrag();

  if (floatingMenu.getIsDraggingMenu()) {
    cancelMenuDrag();
  }

  releasePointer(event.pointerId, 'cancel', event);
};

const handleWindowPointerMove = (event: PointerEvent) => {
  if (handleClipboardWindowPointerMove(event)) {
    return;
  }

  handleMenuWindowPointerMove(event);
};

const buildMousePointerEvent = (event: MouseEvent, type: string): PointerEvent | null => {
  if (!videoElement.value) return null;

  return new PointerEvent(type, {
    pointerId: activeMousePointerId ?? 1,
    pointerType: 'mouse',
    isPrimary: true,
    button: event.button,
    buttons: event.buttons,
    clientX: event.clientX,
    clientY: event.clientY,
    pressure: event.buttons === 0 ? 0 : 0.5
  });
};

const handleMouseDown = (event: MouseEvent) => {
  if (inputMappingCaptureBindingId.value) {
    event.preventDefault();
    if (Date.now() < inputMappingCaptureIgnoreMouseUntil.value) {
      return;
    }
    void applyInputMappingCapturedMouseButton(event);
    return;
  }

  if (isInputMappingEditMode.value) {
    event.preventDefault();
    return;
  }

  if (isConnected.value && isInputMappingMouseModeActive() && handleInputMappingMouseButton('down', event)) {
    event.preventDefault();
    return;
  }

  if (isHidMouseEnabled.value && isMouseLocked.value) {
    event.preventDefault();
    sendHidMouseEvent({
      phase: 'down',
      button: event.button
    });
    return;
  }

  if (shouldIgnoreCompatMouse()) return;
  if (event.button !== 0) return;
  event.preventDefault();

  activeMousePointerId = 1;
  const pointerEvent = buildMousePointerEvent(event, 'pointerdown');
  if (!pointerEvent) return;

  if (activePointers.has(activeMousePointerId) || pendingPointerReleases.has(activeMousePointerId) || queuedPointerReleases.has(activeMousePointerId)) {
    releasePointer(activeMousePointerId, 'cancel', pointerEvent);
  }
  bumpPointerGeneration(activeMousePointerId);
  if (sendPointerMessage('down', pointerEvent)) {
    activePointers.add(activeMousePointerId);
    pendingPointerReleases.delete(activeMousePointerId);
  } else {
    activeMousePointerId = null;
  }
};

const handleWindowMouseMove = (event: MouseEvent) => {
  if (isInputMappingEditMode.value) {
    return;
  }

  if (isConnected.value && isInputMappingMouseModeActive() && handleInputMappingMouseMove(event)) {
    event.preventDefault();
    return;
  }

  if (isHidMouseEnabled.value && isMouseLocked.value) {
    sendHidMouseEvent({
      phase: 'move',
      dx: Math.round(event.movementX),
      dy: Math.round(event.movementY)
    });
    return;
  }

  if (shouldIgnoreCompatMouse()) return;
  if (activeMousePointerId === null || !activePointers.has(activeMousePointerId)) return;
  const pointerEvent = buildMousePointerEvent(event, 'pointermove');
  if (!pointerEvent) return;
  sendPointerMessage('move', pointerEvent);
};

const handleWindowMouseUp = (event: MouseEvent) => {
  if (isInputMappingEditMode.value) {
    return;
  }

  if (isConnected.value && isInputMappingMouseModeActive() && handleInputMappingMouseButton('up', event)) {
    event.preventDefault();
    return;
  }

  if (isHidMouseEnabled.value && isMouseLocked.value) {
    sendHidMouseEvent({
      phase: 'up',
      button: event.button
    });
    return;
  }

  if (shouldIgnoreCompatMouse()) return;
  if (activeMousePointerId === null) return;

  const pointerId = activeMousePointerId;
  const pointerEvent = buildMousePointerEvent(event, 'pointerup');
  activeMousePointerId = null;
  releasePointer(pointerId, 'up', pointerEvent ?? undefined);
};

const handleWindowBlur = () => {
  cancelClipboardDrag();
  cancelMenuDrag();
  releaseInputMapping('blur');
  releaseAllPointers('cancel');
  resetHidInputs();
  void releaseMouseLock();
  syncBackgroundMuteState();
};

const handleWindowFocus = () => {
  syncBackgroundMuteState();
};

const handleVisibilityChange = () => {
  syncBackgroundMuteState();
  clearPendingVideoStreamStallObservation();
  if (document.visibilityState !== 'visible') {
    stopVideoStreamWatchdog();
    clearPendingResumePlayback();
    return;
  }
  if (route.name === 'screencast' && hasLiveConnection()) {
    startVideoFrameMonitor(sessionRuntime.activeConnectionId);
    scheduleResumeMediaPlayback(0);
  }
};

const handlePageHide = () => {
  isPageUnloading = true;
  disableAutoReconnect();
  stopConnection();
  syncBackgroundMuteState();
};

const handlePageShow = () => {
  isPageUnloading = false;
  if (isScreencastRouteActive.value && activeTab.value) {
    enableAutoReconnect();
    scheduleStartConnection();
  }
  syncBackgroundMuteState();
};

const shouldIgnoreKeyboardEvent = (event: KeyboardEvent) => {
  const target = event.target as HTMLElement | null;
  if (!target) {
    return false;
  }

  const tagName = target.tagName;
  return target.isContentEditable
    || tagName === 'INPUT'
    || tagName === 'TEXTAREA'
    || tagName === 'SELECT';
};

const handleWindowKeyDown = (event: KeyboardEvent) => {
  if (shouldIgnoreKeyboardEvent(event)) {
    return;
  }

  if (inputMappingCaptureBindingId.value) {
    event.preventDefault();
    void applyInputMappingCapturedKeyboard(event);
    return;
  }

  if (isInputMappingEditMode.value) {
    event.preventDefault();
    return;
  }

  if (!isConnected.value) {
    return;
  }

  if (!event.repeat && isInputMappingHintsToggleKey(event)) {
    event.preventDefault();
    toggleInputMappingHintsWithNotification();
    return;
  }

  if (!event.repeat && isInputMappingPauseToggleKey(event)) {
    event.preventDefault();
    toggleInputMappingPausedWithNotification();
    return;
  }

  if (!event.repeat && isMouseCaptureToggleKey(event) && canUseMouseLock()) {
    event.preventDefault();
    void toggleMouseLock();
    return;
  }

  if (handleInputMappingKeyboard('down', event)) {
    event.preventDefault();
    return;
  }

  sendKeyboardEvent('down', event);
  event.preventDefault();
};

const handleWindowKeyUp = (event: KeyboardEvent) => {
  if (shouldIgnoreKeyboardEvent(event)) {
    return;
  }

  if (isInputMappingEditMode.value) {
    event.preventDefault();
    return;
  }

  if (!isConnected.value) {
    return;
  }

  if (
    isInputMappingHintsToggleKey(event)
    || isInputMappingPauseToggleKey(event)
    || (isMouseCaptureToggleKey(event) && canUseMouseLock())
  ) {
    event.preventDefault();
    return;
  }

  if (handleInputMappingKeyboard('up', event)) {
    event.preventDefault();
    return;
  }

  sendKeyboardEvent('up', event);
  event.preventDefault();
};

const handleMouseWheel = (event: WheelEvent) => {
  if (isConnected.value && isInputMappingMouseModeActive() && handleInputMappingMouseWheel(event)) {
    event.preventDefault();
    return;
  }

  if (!isConnected.value || !isHidMouseEnabled.value || !isMouseLocked.value) {
    return;
  }

  sendHidMouseEvent({
    phase: 'wheel',
    wheelX: Math.round(event.deltaX),
    wheelY: Math.round(event.deltaY)
  });
  event.preventDefault();
};

const handlePointerLockChange = () => {
  syncPointerLockState();
  if (!isInputMappingEnabled.value || isInputMappingPaused.value) {
    return;
  }

  inputMappingController.executeCommands(inputMappingController.runtime.handleMouseMove({
    movementX: 0,
    movementY: 0,
    pointerLocked: document.pointerLockElement === videoElement.value,
    pressedButtons: 0
  }).commands);
};

const syncFloatingElementsToStage = () => {
  if (hasInitializedFloatingMenuPlacement) {
    initializeMenuPosition();
  }

  if (isClipboardWindowVisible.value || clipboardWindowX.value !== 0 || clipboardWindowY.value !== 0) {
    clampClipboardWindowToStage();
  }
};

const handleVideoMetadataLoaded = () => {
  syncVideoFrameSize();
  refreshInputMappingStickerLayout();
  void nextTick(syncFloatingElementsToStage);
  scheduleDisplayResize();
};

const handleVideoResize = () => {
  syncVideoFrameSize();
  refreshInputMappingStickerLayout();
  void nextTick(syncFloatingElementsToStage);
  scheduleDisplayResize();
};

const handleWindowResize = () => {
  refreshInputMappingStickerLayout();
  syncFloatingElementsToStage();
  scheduleDisplayResize();
};

const handleWindowPointerDown = () => {
  // 浏览器自动播放策略要求通过用户手势恢复音频播放。
  void resumeMediaPlayback();
};

const initializeFloatingMenuPlacement = () => {
  loadPersistedMenuPlacement();
  initializeMenuPosition();
  hasInitializedFloatingMenuPlacement = true;
};

const handleVideoTimeUpdate = () => {
  if (!videoElement.value) {
    return;
  }

  if (videoElement.value.currentTime > 0.01) {
    hideLastFrameOverlay();
  }
};

const attachPageEventListeners = () => {
  if (isPageEventListenersAttached) {
    if (attachedVideoElement !== videoElement.value) {
      attachedVideoElement?.removeEventListener('loadedmetadata', handleVideoMetadataLoaded);
      attachedVideoElement?.removeEventListener('resize', handleVideoResize);
      attachedVideoElement?.removeEventListener('timeupdate', handleVideoTimeUpdate);
      attachedVideoElement = videoElement.value;
      attachedVideoElement?.addEventListener('loadedmetadata', handleVideoMetadataLoaded);
      attachedVideoElement?.addEventListener('resize', handleVideoResize);
      attachedVideoElement?.addEventListener('timeupdate', handleVideoTimeUpdate);
    }
    return;
  }

  window.addEventListener('pointermove', handleWindowPointerMove);
  window.addEventListener('pointerdown', handleWindowPointerDown);
  window.addEventListener('pointerup', handleWindowPointerUp);
  window.addEventListener('pointercancel', handleWindowPointerCancel);
  window.addEventListener('mousemove', handleWindowMouseMove);
  window.addEventListener('mouseup', handleWindowMouseUp);
  window.addEventListener('blur', handleWindowBlur);
  window.addEventListener('keydown', handleWindowKeyDown);
  window.addEventListener('keyup', handleWindowKeyUp);
  window.addEventListener('wheel', handleMouseWheel, { passive: false });
  window.addEventListener('pagehide', handlePageHide);
  window.addEventListener('pageshow', handlePageShow);
  document.addEventListener('pointerlockchange', handlePointerLockChange);
  window.addEventListener('resize', handleWindowResize);
  attachedVideoElement = videoElement.value;
  attachedVideoElement?.addEventListener('loadedmetadata', handleVideoMetadataLoaded);
  attachedVideoElement?.addEventListener('resize', handleVideoResize);
  attachedVideoElement?.addEventListener('timeupdate', handleVideoTimeUpdate);
  isPageEventListenersAttached = true;
};

const detachPageEventListeners = () => {
  if (!isPageEventListenersAttached && !attachedVideoElement) {
    return;
  }

  window.removeEventListener('pointermove', handleWindowPointerMove);
  window.removeEventListener('pointerdown', handleWindowPointerDown);
  window.removeEventListener('pointerup', handleWindowPointerUp);
  window.removeEventListener('pointercancel', handleWindowPointerCancel);
  window.removeEventListener('mousemove', handleWindowMouseMove);
  window.removeEventListener('mouseup', handleWindowMouseUp);
  window.removeEventListener('blur', handleWindowBlur);
  window.removeEventListener('keydown', handleWindowKeyDown);
  window.removeEventListener('keyup', handleWindowKeyUp);
  window.removeEventListener('wheel', handleMouseWheel);
  window.removeEventListener('pagehide', handlePageHide);
  window.removeEventListener('pageshow', handlePageShow);
  document.removeEventListener('pointerlockchange', handlePointerLockChange);
  window.removeEventListener('resize', handleWindowResize);
  attachedVideoElement?.removeEventListener('loadedmetadata', handleVideoMetadataLoaded);
  attachedVideoElement?.removeEventListener('resize', handleVideoResize);
  attachedVideoElement?.removeEventListener('timeupdate', handleVideoTimeUpdate);
  attachedVideoElement = null;
  isPageEventListenersAttached = false;
};

const setupVideoContainerResizeObserver = () => {
  if (!videoContainer.value || typeof ResizeObserver === 'undefined') {
    return;
  }

  videoContainerResizeObserver?.disconnect();
  videoContainerResizeObserver = new ResizeObserver(() => {
    handleWindowResize();
  });
  videoContainerResizeObserver.observe(videoContainer.value);
};

const teardownVideoContainerResizeObserver = () => {
  videoContainerResizeObserver?.disconnect();
  videoContainerResizeObserver = null;
};

watch(
  () => deviceId.value,
  () => remoteClipboard.handleDeviceChanged()
);

watch(
  () => route.query,
  async () => {
    await loadActiveInputMappingProfile();
    await consumeIncomingTab(selectedDeviceName.value, t('Screencast.DefaultTabTitle', '设备投屏'), syncRefsFromActiveTab, handleTabOpened);
  }
);

watch(
  isInputMappingEditMode,
  async (enabled) => {
    if (enabled) {
      activeFloatingMenuPage.value = 'inputMapping';
      isMenuExpanded.value = true;
    }
    if (!hasInitializedFloatingMenuPlacement) {
      return;
    }
    await nextTick();
    ensureMenuInsideStage();
  },
  { immediate: true }
);

watch(
  activeFloatingMenuItemCount,
  async (itemCount) => {
    floatingMenuLayout.expandedLength = getMenuExpandedLength(itemCount);
    if (!hasInitializedFloatingMenuPlacement) {
      return;
    }
    await nextTick();
    ensureMenuInsideStage();
  },
  { immediate: true }
);

watch(
  () => canUseFlexDisplay.value,
  (enabled) => {
    sessionRuntime.lastDisplayResizeRequest = null;
    if (enabled) {
      scheduleDisplayResize(0);
      startFlexDisplayHeartbeat();
      return;
    }

    clearPendingDisplayResize();
    stopFlexDisplayHeartbeat();
  },
  { immediate: true }
);

watch(backgroundMute, () => {
  syncBackgroundMuteState();
});

watch(debugMode, (enabled) => {
  if (!enabled) {
    isVideoStatsOverlayVisible.value = false;
  }
});

const cleanupCastViewResources = (preserveForBackground: boolean) => {
  const preserveBackendSession = preserveForBackground && !isPageUnloading;
  rtcConfigRequest.dispose();
  remoteClipboard.dispose();
  cancelDeviceContextRequests();
  disableAutoReconnect();
  cleanupPersistTabs();
  detachPageEventListeners();
  stopPointerMoveFlushLoop();
  stopPointerControlFlushLoop();
  stopPointerReleaseFlushLoop();
  teardownVideoContainerResizeObserver();
  stopFlexDisplayHeartbeat();
  clearPendingInputMappingAimAreaSave();
  void releaseMouseLock();
  releaseInputMapping('disconnect');
  releaseAllPointers('cancel');
  cancelMenuDrag();

  if (!preserveBackendSession) {
    releaseWebPage(isPageUnloading);
    disposeAllPersistedConnections();
  }

  setViewingTab('');
  screencastSession.lifecycle.stop(preserveBackendSession);
  enforceActiveSessionLimit();
  if (preserveBackendSession) {
    showLastFrameOverlayForTab();
  }
};

onMounted(async () => {
  window.addEventListener('blur', syncBackgroundMuteState);
  window.addEventListener('focus', handleWindowFocus);
  document.addEventListener('visibilitychange', handleVisibilityChange);
  enableAutoReconnect();
  loadPersistedTabs(syncRefsFromActiveTab, t('Screencast.DefaultTabTitle', '设备投屏'));
  await loadActiveInputMappingProfile();
  initializeFloatingMenuPlacement();
  attachPageEventListeners();
  syncBackgroundMuteState();
  setupVideoContainerResizeObserver();

  if (!isScreencastRouteActive.value) {
    return;
  }

  const consumed = await consumeIncomingTab(selectedDeviceName.value, t('Screencast.DefaultTabTitle', '设备投屏'), syncRefsFromActiveTab, handleTabOpened);
  if (consumed) {
    hasUsedInitialConnectionWarmup = true;
    return;
  }

  if (activeTabKey.value) {
    syncRefsFromActiveTab();
    await syncRouteToActiveTab();
  }

  if (activeTab.value) {
    if (screencastSession.lifecycle.restore()) {
      void refreshDeviceContext();
      hasUsedInitialConnectionWarmup = true;
      return;
    }
    await refreshDeviceContext();
    scheduleStartConnection(hasUsedInitialConnectionWarmup ? 0 : 350);
    hasUsedInitialConnectionWarmup = true;
  }
});

onActivated(async () => {
  setViewingTab(activeTabKey.value);
  if (!hasHandledInitialActivation) {
    hasHandledInitialActivation = true;
    return;
  }

  enableAutoReconnect();
  attachPageEventListeners();
  syncBackgroundMuteState();
  await loadActiveInputMappingProfile();
  initializeFloatingMenuPlacement();
  setupVideoContainerResizeObserver();

  const consumed = await consumeIncomingTab(selectedDeviceName.value, t('Screencast.DefaultTabTitle', '设备投屏'), syncRefsFromActiveTab, handleTabOpened);
  if (consumed) {
    return;
  }

  if (activeTab.value) {
    if (screencastSession.lifecycle.restore()) {
      void refreshDeviceContext();
      return;
    }
    await refreshDeviceContext();
    scheduleStartConnection();
  }
});

onDeactivated(() => {
  cleanupCastViewResources(true);
});

onUnmounted(() => {
  window.removeEventListener('blur', syncBackgroundMuteState);
  window.removeEventListener('focus', handleWindowFocus);
  document.removeEventListener('visibilitychange', handleVisibilityChange);
  cleanupCastViewResources(false);
});

watch(activeCastSessionCount, enforceActiveSessionLimit);
</script>

<style scoped>
.screen-page {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 0;
  position: relative;
  background: var(--fluent-bg-layer);
  overflow: hidden;
}

.screen-page:fullscreen {
  background: #000;
}

.screen-page:fullscreen :deep(.workspace-tabs) {
  display: none;
}

.screen-page:fullscreen :deep(.stream-stage) {
  flex: 1 1 auto;
  height: 100%;
}

.cast-tabs {
  display: flex;
  align-items: stretch;
  gap: 0;
  height: 46px;
  padding: 8px 10px 0;
  background: var(--fluent-bg-base);
  border-bottom: 1px solid var(--fluent-stroke-default);
  overflow-x: auto;
  flex-shrink: 0;
}

.cast-tab {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: flex-start;
  gap: 8px;
  min-width: 0;
  min-height: 0;
  width: clamp(120px, 15vw, 200px);
  max-width: 200px;
  height: 38px;
  padding: 0 10px 0 12px;
  border: 1px solid transparent;
  border-bottom: none;
  border-radius: 8px 8px 0 0;
  color: var(--fluent-text-secondary);
  background: rgba(255, 255, 255, 0.02);
  cursor: pointer;
  transition: background 0.2s, color 0.2s, border-color 0.2s;
  font-size: 13px;
  font-weight: 600;
  margin-bottom: 0;
  flex: 0 0 auto;
}

.cast-tab:hover {
  background: rgba(255, 255, 255, 0.06);
  color: var(--fluent-text-primary);
}

.cast-tab--active {
  color: var(--fluent-text-primary);
  background: var(--fluent-bg-layer);
  border-color: var(--fluent-stroke-default);
  border-bottom-color: var(--fluent-bg-layer);
  z-index: 1;
}

.cast-tab--active:hover {
  background: var(--fluent-bg-layer);
}

.cast-tab__label {
  flex: 1 1 auto;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  text-align: left;
}

.cast-tab__close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  font-size: 10px;
  line-height: 1;
  opacity: 0.58;
  transition: all 0.2s;
  color: var(--fluent-text-tertiary);
  flex: 0 0 auto;
}

.cast-tab:hover .cast-tab__close,
.cast-tab--active .cast-tab__close {
  opacity: 0.9;
}

.cast-tab__close:hover {
  background: rgba(255, 255, 255, 0.1);
  opacity: 1 !important;
  color: var(--fluent-text-primary);
}

.cast-tab--empty {
  width: clamp(120px, 15vw, 200px);
  background: rgba(255, 255, 255, 0.015);
  border-color: rgba(255, 255, 255, 0.04);
  pointer-events: none;
}

.stream-shell {
  --bg-elevated: rgba(43, 43, 46, 0.74);
  --stroke: rgba(255, 255, 255, 0.08);
  --text-soft: rgba(255, 255, 255, 0.68);
  position: relative;
  width: 100%;
  flex: 1;
  min-height: 0;
  background: var(--fluent-bg-layer);
}

.video-debug-overlay {
  position: absolute;
  top: 14px;
  left: 14px;
  z-index: 6;
  min-width: 260px;
  max-width: min(420px, calc(100% - 28px));
  padding: 12px 14px;
  border-radius: 10px;
  color: rgba(255, 255, 255, 0.92);
  background: rgba(24, 24, 26, 0.82);
  border: 1px solid rgba(255, 255, 255, 0.12);
  box-shadow: 0 16px 42px rgba(0, 0, 0, 0.36);
  backdrop-filter: blur(12px);
  pointer-events: none;
  font-size: 12px;
}

.video-debug-overlay__title {
  font-size: 14px;
  font-weight: 700;
  margin-bottom: 8px;
  text-align: center;
}

.video-debug-overlay__grid {
  display: grid;
  grid-template-columns: max-content 1fr;
  gap: 5px 12px;
  align-items: center;
}

.video-debug-overlay__label {
  color: rgba(255, 255, 255, 0.78);
  font-weight: 600;
  text-align: right;
}

.video-debug-overlay__value {
  color: rgba(255, 255, 255, 0.9);
  font-family: Consolas, 'SFMono-Regular', monospace;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.input-mapping-edit-scrim {
  position: absolute;
  inset: 0;
  z-index: 3;
  pointer-events: auto;
  background: rgba(64, 68, 76, 0.34);
}

.input-mapping-sticker-layer {
  position: absolute;
  inset: 0;
  z-index: 4;
  pointer-events: none;
  user-select: none;
}

.input-mapping-swipe-path {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
  pointer-events: none;
}

.input-mapping-swipe-path polyline {
  fill: none;
  stroke: var(--fluent-accent-default);
  stroke-width: 3;
  stroke-linecap: round;
  stroke-linejoin: round;
  filter: drop-shadow(0 0 6px color-mix(in srgb, var(--fluent-accent-default) 58%, transparent));
}

.input-mapping-sticker {
  position: absolute;
  min-width: 34px;
  transform: translate(-50%, -50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  color: rgba(255, 255, 255, 0.95);
  font-size: 12px;
  line-height: 1.2;
  font-weight: 600;
  text-align: center;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.86);
}

.input-mapping-sticker--editing {
  pointer-events: auto;
  cursor: grab;
}

.input-mapping-sticker--editing:active {
  cursor: grabbing;
}

.input-mapping-sticker--selected {
  filter: drop-shadow(0 0 0.5px rgba(255, 255, 255, 0.8)) drop-shadow(0 0 10px color-mix(in srgb, var(--fluent-accent-default) 48%, transparent));
}

.input-mapping-sticker__key {
  min-width: 20px;
  min-height: 20px;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(45, 49, 58, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.18);
  box-shadow: 0 5px 14px rgba(0, 0, 0, 0.24), inset 0 1px 0 rgba(255, 255, 255, 0.12);
  font-size: 13px;
  line-height: 16px;
  color: #fff;
}

.input-mapping-sticker__label {
  min-height: 14px;
  max-width: 70px;
  color: rgba(255, 255, 255, 0.9);
  font-size: 11px;
  font-weight: 500;
  line-height: 1.25;
  word-break: keep-all;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.input-mapping-sticker__label--hidden {
  visibility: hidden;
}

.input-mapping-sticker--mouse .input-mapping-sticker__key {
  color: #dff7ff;
}

.input-mapping-sticker--joystick,
.input-mapping-sticker--look {
  min-width: var(--joystick-size, 76px);
  min-height: var(--joystick-size, 76px);
}

.input-mapping-sticker__dpad {
  display: grid;
  grid-template-columns: repeat(3, calc(var(--joystick-size, 76px) * 0.29));
  grid-template-rows: repeat(3, calc(var(--joystick-size, 76px) * 0.29));
  align-items: center;
  justify-items: center;
  width: var(--joystick-size, 76px);
  height: var(--joystick-size, 76px);
  padding: calc(var(--joystick-size, 76px) * 0.07);
  border-radius: 50%;
  background: rgba(42, 45, 51, 0.64);
  border: 1px solid rgba(255, 255, 255, 0.12);
  box-shadow: 0 10px 24px rgba(0, 0, 0, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.1);
}

.input-mapping-sticker--look .input-mapping-sticker__dpad {
  background: rgba(33, 43, 54, 0.7);
  border-color: color-mix(in srgb, var(--fluent-accent-default) 42%, rgba(255, 255, 255, 0.16));
}

.input-mapping-sticker__dpad-key {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: calc(var(--joystick-size, 76px) * 0.29);
  height: calc(var(--joystick-size, 76px) * 0.29);
  color: rgba(255, 255, 255, 0.98);
  font-size: max(10px, calc(var(--joystick-size, 76px) * 0.16));
  font-weight: 700;
  line-height: 1;
}

.input-mapping-sticker__dpad-center {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: calc(var(--joystick-size, 76px) * 0.31);
  height: calc(var(--joystick-size, 76px) * 0.31);
  border-radius: 50%;
  color: #dff7ff;
  background: color-mix(in srgb, var(--fluent-accent-default) 24%, rgba(17, 24, 39, 0.72));
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14);
}

.input-mapping-sticker__dpad-center svg {
  width: 66%;
  height: 66%;
}

.input-mapping-sticker--aimArea {
  width: var(--aim-area-width, 120px);
  height: var(--aim-area-height, 80px);
  min-width: 28px;
  min-height: 28px;
}

.input-mapping-sticker--aimArea:not(.input-mapping-sticker--editing) {
  display: none;
}

.input-mapping-sticker__aim-area {
  position: relative;
  width: 100%;
  height: 100%;
  border-radius: 6px;
  border: 2px solid color-mix(in srgb, var(--fluent-accent-default) 72%, #fff);
  background: color-mix(in srgb, var(--fluent-accent-default) 12%, transparent);
  box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.35), 0 0 16px color-mix(in srgb, var(--fluent-accent-default) 34%, transparent);
}

.input-mapping-sticker__aim-handle {
  position: absolute;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: #fff;
  border: 2px solid var(--fluent-accent-default);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.38);
}

.input-mapping-sticker__aim-handle--nw {
  left: -7px;
  top: -7px;
  cursor: nwse-resize;
}

.input-mapping-sticker__aim-handle--ne {
  right: -7px;
  top: -7px;
  cursor: nesw-resize;
}

.input-mapping-sticker__aim-handle--sw {
  left: -7px;
  bottom: -7px;
  cursor: nesw-resize;
}

.input-mapping-sticker__aim-handle--se {
  right: -7px;
  bottom: -7px;
  cursor: nwse-resize;
}

.input-mapping-config-panel__dpad-bindings {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
}

.input-mapping-palette {
  position: absolute;
  z-index: 18;
  width: 246px;
  max-height: min(360px, calc(100% - 32px));
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  padding: 14px;
  border-radius: 8px;
  background: color-mix(in srgb, var(--fluent-bg-layer) 94%, #111827);
  border: 1px solid var(--fluent-stroke-default);
  box-shadow: 0 18px 44px rgba(0, 0, 0, 0.34);
  backdrop-filter: blur(14px);
  overflow-y: auto;
}

.input-mapping-palette__item {
  min-width: 0;
  height: 74px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: 6px 4px;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: var(--fluent-text-secondary);
  font-size: 12px;
  line-height: 1.2;
  cursor: pointer;
  transition: background 0.16s ease, border-color 0.16s ease, color 0.16s ease;
}

.input-mapping-palette__item:hover {
  background: var(--fluent-control-fill-secondary);
  border-color: var(--fluent-stroke-secondary);
  color: var(--fluent-text-primary);
}

.input-mapping-palette__icon {
  width: 38px;
  height: 38px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  color: #6dd7ff;
  background: color-mix(in srgb, var(--fluent-accent-default) 18%, rgba(37, 47, 68, 0.78));
}

.input-mapping-palette__icon svg {
  width: 23px;
  height: 23px;
}

.input-mapping-config-panel {
  position: absolute;
  z-index: 18;
  color: var(--fluent-text-primary);
}

.input-mapping-config-panel__body {
  width: 248px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 14px;
  border-radius: 8px;
  background: color-mix(in srgb, var(--fluent-bg-layer) 92%, #111827);
  border: 1px solid var(--fluent-stroke-default);
  box-shadow: 0 18px 44px rgba(0, 0, 0, 0.34);
  backdrop-filter: blur(14px);
}

.input-mapping-config-panel__title {
  min-height: 20px;
  font-size: 14px;
  font-weight: 600;
  color: var(--fluent-text-primary);
}

.input-mapping-config-panel label {
  display: grid;
  grid-template-columns: 82px minmax(0, 1fr);
  align-items: center;
  gap: 10px;
  font-size: 12px;
  color: var(--fluent-text-secondary);
}

.input-mapping-config-panel input,
.input-mapping-config-panel__select,
.input-mapping-config-panel__capture-btn {
  min-width: 0;
  height: 30px;
  border: 1px solid var(--fluent-stroke-default);
  border-radius: 4px;
  background: var(--fluent-control-fill-default);
  color: var(--fluent-text-primary);
  padding: 0 10px;
  font-size: 12px;
}

.input-mapping-config-panel input:focus {
  border-color: var(--fluent-accent-default);
  outline: none;
}

.input-mapping-config-panel__select {
  appearance: none;
  padding-right: 28px;
  background-image: url("data:image/svg+xml,%3Csvg width='12' height='12' viewBox='0 0 12 12' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M3 4.5L6 7.5L9 4.5' fill='none' stroke='%23aeb4bf' stroke-width='1.4' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 9px center;
  cursor: pointer;
}

.input-mapping-config-panel__capture-btn {
  cursor: pointer;
}

.input-mapping-config-panel input[type='number'] {
  padding-right: 28px;
  background-image: url("data:image/svg+xml,%3Csvg width='12' height='16' viewBox='0 0 12 16' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M3.2 6L6 3.2L8.8 6' fill='none' stroke='%23aeb4bf' stroke-width='1.35' stroke-linecap='round' stroke-linejoin='round'/%3E%3Cpath d='M3.2 10L6 12.8L8.8 10' fill='none' stroke='%23aeb4bf' stroke-width='1.35' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 9px center;
}

.input-mapping-config-panel__select:hover {
  border-color: var(--fluent-accent-default);
  background-color: var(--fluent-control-fill-secondary);
}

.input-mapping-config-panel__capture-btn:hover {
  border-color: var(--fluent-accent-default);
  background: var(--fluent-control-fill-secondary);
}

.input-mapping-config-panel__switch {
  justify-self: end;
  width: 38px;
  height: 20px;
  border: 0;
  border-radius: 999px;
  background: var(--fluent-accent-default);
  position: relative;
  padding: 0;
  cursor: pointer;
  transition: background 0.16s ease;
}

.input-mapping-config-panel__switch::after {
  content: '';
  position: absolute;
  right: 2px;
  top: 2px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #fff;
  transition: transform 0.16s ease;
}

.input-mapping-config-panel__switch.is-off {
  background: var(--fluent-control-fill-secondary);
}

.input-mapping-config-panel__switch.is-off::after {
  transform: translateX(-18px);
}

.input-mapping-config-panel__delete {
  height: 30px;
  border: 1px solid color-mix(in srgb, #ff5f5f 42%, var(--fluent-stroke-default));
  border-radius: 4px;
  background: color-mix(in srgb, #ff5f5f 12%, var(--fluent-control-fill-default));
  color: #ffb3b3;
  font-size: 12px;
  cursor: pointer;
  transition: background 0.16s ease, border-color 0.16s ease, color 0.16s ease;
}

.input-mapping-config-panel__delete:hover {
  border-color: color-mix(in srgb, #ff5f5f 68%, var(--fluent-stroke-default));
  background: color-mix(in srgb, #ff5f5f 20%, var(--fluent-control-fill-default));
  color: #ffd6d6;
}

.floating-menu {
  position: absolute;
  z-index: 20;
  display: flex;
  align-items: center;
  padding: 5px;
  border: 0;
  border-radius: 24px;
  background: rgba(30, 30, 30, 0.72);
  backdrop-filter: blur(12px);
  box-shadow: 0 10px 26px rgba(0, 0, 0, 0.28);
  user-select: none;
  touch-action: none;
  transition: transform 0.2s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.2s;
}

.floating-menu.layout-vertical {
  flex-direction: column;
}

.floating-menu.layout-horizontal {
  flex-direction: row;
}

.floating-menu.layout-horizontal.dock-right {
  flex-direction: row-reverse;
}

.floating-menu.is-docked.dock-left:not(:hover):not(.expanded):not(.is-dragging) {
  transform: translateX(-44px);
  opacity: 0.34;
}

.floating-menu.is-docked.dock-right:not(:hover):not(.expanded):not(.is-dragging) {
  transform: translateX(44px);
  opacity: 0.34;
}

.menu-toggle,
.menu-item {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  border: 0;
  border-radius: 50%;
  color: rgba(255, 255, 255, 0.94);
  background: transparent;
  box-shadow: none;
  cursor: pointer;
  padding: 0;
}

.menu-toggle svg,
.menu-item svg {
  width: 18px;
  height: 18px;
}

.menu-items {
  display: flex;
  gap: 6px;
}

.floating-menu.layout-vertical .menu-items {
  flex-direction: column;
  margin-top: 6px;
  padding-top: 6px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  margin-left: 0;
  padding-left: 0;
  border-left: none;
}

.floating-menu.layout-horizontal .menu-items {
  flex-direction: row;
  margin-left: 6px;
  padding-left: 6px;
  border-left: 1px solid rgba(255, 255, 255, 0.08);
  margin-top: 0;
  padding-top: 0;
  border-top: none;
}

.floating-menu.layout-horizontal.dock-right .menu-items {
  margin-left: 0;
  padding-left: 0;
  border-left: none;
  margin-right: 6px;
  padding-right: 6px;
  border-right: 1px solid rgba(255, 255, 255, 0.08);
}

.menu-item {
  background: transparent;
}

.menu-toggle:hover,
.menu-item:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.1);
}

.menu-item--danger {
  color: #ffcece;
}

.menu-item:disabled,
.menu-item--disabled {
  color: rgba(255, 255, 255, 0.34);
  cursor: not-allowed;
}

.menu-item:disabled svg,
.menu-item--disabled svg {
  opacity: 0.72;
}

.status-indicator {
  position: absolute;
  top: 1px;
  right: 1px;
  width: 12px;
  height: 12px;
}

.dot {
  width: 8px;
  height: 8px;
  margin: 2px;
  border-radius: 50%;
  background: #ff6b6b;
}

.dot.connecting {
  background: #f6c45d;
  animation: pulse 1.4s infinite;
}

.dot.connected {
  background: #6ae28a;
}

@keyframes pulse {
  0% {
    box-shadow: 0 0 0 0 rgba(246, 196, 93, 0.56);
  }
  100% {
    box-shadow: 0 0 0 8px rgba(246, 196, 93, 0);
  }
}

.empty-state {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  z-index: 10;
  background: var(--fluent-bg-layer);
}

.empty-state__icon {
  width: 64px;
  height: 64px;
  margin-bottom: 16px;
  color: var(--fluent-text-tertiary);
}

.empty-state__title {
  font-size: 18px;
  font-weight: 600;
  color: var(--fluent-text-primary);
  margin-bottom: 8px;
}

.empty-state__desc {
  font-size: 13px;
  color: var(--fluent-text-secondary);
}

.clipboard-float {
  position: absolute;
  right: 28px;
  bottom: 28px;
  width: min(380px, calc(100vw - 40px));
  min-height: 220px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  border-radius: 16px;
  background: var(--fluent-bg-layer);
  border: 1px solid var(--fluent-stroke-default);
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.24), 0 2px 8px rgba(0, 0, 0, 0.12);
  z-index: 31;
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
}

.clipboard-float__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  cursor: move;
  user-select: none;
}

.clipboard-float__title {
  font-size: 14px;
  font-weight: 600;
  color: var(--fluent-text-primary);
  display: flex;
  align-items: center;
  gap: 8px;
}

.clipboard-float__title::before {
  content: '';
  display: block;
  width: 4px;
  height: 14px;
  background: var(--fluent-accent-default);
  border-radius: 2px;
}

.clipboard-float__actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

.clipboard-float__btn {
  border: none;
  border-radius: 6px;
  padding: 4px 10px;
  background: rgba(255, 255, 255, 0.06);
  color: var(--fluent-text-secondary);
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.clipboard-float__btn:hover {
  background: rgba(255, 255, 255, 0.12);
  color: var(--fluent-text-primary);
}

.clipboard-float__btn--close {
  padding: 4px;
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
}

.clipboard-float__btn--close svg {
  width: 14px;
  height: 14px;
}

.clipboard-float__btn--close:hover {
  background: rgba(239, 68, 68, 0.2);
  color: #ef4444;
}

.clipboard-float__editor {
  flex: 1 1 auto;
  min-height: 160px;
  resize: vertical;
  border: 1px solid var(--fluent-stroke-default);
  border-radius: 8px;
  padding: 12px;
  background: rgba(0, 0, 0, 0.2);
  color: var(--fluent-text-primary);
  font-size: 13px;
  line-height: 1.5;
  font-family: inherit;
  caret-color: var(--fluent-accent-default);
  transition: border-color 0.2s, box-shadow 0.2s;
}

.clipboard-float__editor:focus {
  outline: none;
  border-color: var(--fluent-accent-default);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--fluent-accent-default) 18%, transparent);
}

.clipboard-float__editor::selection {
  background: color-mix(in srgb, var(--fluent-accent-default) 42%, transparent);
  color: var(--fluent-text-primary);
  -webkit-text-fill-color: var(--fluent-text-primary);
}

.clipboard-float__editor::-moz-selection {
  background: color-mix(in srgb, var(--fluent-accent-default) 42%, transparent);
  color: var(--fluent-text-primary);
}

.clipboard-float__editor::placeholder {
  color: var(--fluent-text-tertiary);
}

.clipboard-float__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  color: var(--fluent-text-secondary);
}

.clipboard-float__indicators {
  display: flex;
  align-items: center;
  gap: 8px;
}

.clipboard-float__sync-indicator {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--fluent-text-tertiary);
  transition: background-color 0.3s;
}

.clipboard-float__sync-indicator.is-active {
  background: var(--fluent-accent-default);
  animation: pulse-sync 1.5s infinite;
}

.input-mapping-profile-dialog-backdrop {
  position: absolute;
  inset: 0;
  z-index: 42;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: rgba(0, 0, 0, 0.36);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
}

.input-mapping-profile-dialog {
  width: min(420px, calc(100vw - 40px));
  border: 1px solid var(--fluent-stroke-default);
  border-radius: 8px;
  background: var(--fluent-bg-layer);
  box-shadow: 0 18px 48px rgba(0, 0, 0, 0.32);
  color: var(--fluent-text-primary);
}

.input-mapping-profile-dialog__header,
.input-mapping-profile-dialog__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 16px;
}

.input-mapping-profile-dialog__header {
  border-bottom: 1px solid var(--fluent-stroke-default);
}

.input-mapping-profile-dialog__title {
  font-size: 14px;
  font-weight: 600;
}

.input-mapping-profile-dialog__close {
  width: 28px;
  height: 28px;
  padding: 0;
  border: 0;
  border-radius: 6px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  color: var(--fluent-text-secondary);
  cursor: pointer;
}

.input-mapping-profile-dialog__close:hover {
  background: var(--fluent-control-fill-secondary);
  color: var(--fluent-text-primary);
}

.input-mapping-profile-dialog__close svg {
  width: 16px;
  height: 16px;
}

.input-mapping-profile-dialog__body {
  display: grid;
  gap: 12px;
  padding: 16px;
}

.input-mapping-profile-dialog__body label {
  display: grid;
  gap: 6px;
  color: var(--fluent-text-secondary);
  font-size: 12px;
}

.input-mapping-profile-dialog__body input,
.input-mapping-profile-dialog__body textarea {
  width: 100%;
  box-sizing: border-box;
  border: 1px solid var(--fluent-stroke-default);
  border-radius: 6px;
  padding: 8px 10px;
  background: var(--fluent-control-fill-default);
  color: var(--fluent-text-primary);
  font: inherit;
}

.input-mapping-profile-dialog__body textarea {
  resize: vertical;
  min-height: 76px;
}

.input-mapping-profile-dialog__body input:focus,
.input-mapping-profile-dialog__body textarea:focus {
  outline: none;
  border-color: var(--fluent-accent-default);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--fluent-accent-default) 18%, transparent);
}

.input-mapping-profile-dialog__footer {
  justify-content: flex-end;
  border-top: 1px solid var(--fluent-stroke-default);
}

.input-mapping-profile-dialog__btn {
  min-width: 72px;
  min-height: 32px;
  padding: 6px 12px;
  border: 1px solid var(--fluent-stroke-default);
  border-radius: 6px;
  background: var(--fluent-control-fill-default);
  color: var(--fluent-text-primary);
  cursor: pointer;
}

.input-mapping-profile-dialog__btn:hover {
  background: var(--fluent-control-fill-secondary);
}

.input-mapping-profile-dialog__btn--primary {
  border-color: var(--fluent-accent-default);
  background: var(--fluent-accent-default);
  color: #fff;
}

@keyframes pulse-sync {
  0% {
    box-shadow: 0 0 0 0 color-mix(in srgb, var(--fluent-accent-default) 40%, transparent);
  }
  70% {
    box-shadow: 0 0 0 4px color-mix(in srgb, var(--fluent-accent-default) 0%, transparent);
  }
  100% {
    box-shadow: 0 0 0 0 color-mix(in srgb, var(--fluent-accent-default) 0%, transparent);
  }
}

.fade-slide-up-enter-active,
.fade-slide-up-leave-active {
  transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
}

.fade-slide-up-enter-from,
.fade-slide-up-leave-to {
  opacity: 0;
  transform: translateY(16px) scale(0.96);
}

@media (max-width: 768px) {
  .clipboard-float {
    left: 16px;
    right: 16px;
    bottom: 16px;
    width: auto;
    min-height: 200px;
  }

  .clipboard-float__editor {
    min-height: 140px;
  }
}
</style>
