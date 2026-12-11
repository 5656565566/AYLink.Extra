<template>
  <SettingSection v-if="currentUser" :title="t('Settings.AccountSection', '账户')">
    <SettingItem :title="t('Settings.CurrentLogin', '当前登录')" :description="currentUser.Username">
    </SettingItem>
    <SettingItem
      v-if="canChangeOwnPassword"
      :title="t('Settings.ChangePassword', '修改密码')"
      :description="t('Settings.ChangePasswordDescription', '修改当前登录账号的密码，修改后需要重新登录')"
    >
      <button class="ui-control ui-button" @click="showChangePasswordDialog = true">{{ t('Settings.ChangePassword', '修改密码') }}</button>
    </SettingItem>
    <SettingItem
      v-if="canManageAccounts"
      :title="t('Settings.AccountManagement', '账户管理')"
      :description="t('Settings.AccountManagementDescription', '管理本地用户、角色和权限')"
    >
      <button class="ui-control ui-button" @click="openAccountManagement">{{ t('Common.Open', '打开') }}</button>
    </SettingItem>
    <SettingItem
      :title="t('Settings.LogoutAll', '退出所有会话')"
      :description="t('Settings.LogoutAllDescription', '结束当前账户的所有会话，包括当前浏览器以及其他已登录设备')"
    >
      <button class="ui-control ui-button" :disabled="loggingOutAll" @click="handleLogoutAll">
        {{ loggingOutAll ? t('Settings.Saving', '保存中...') : t('Settings.LogoutAll', '退出所有会话') }}
      </button>
    </SettingItem>
    <SettingItem
      :title="t('Common.Logout', '退出登录')"
      :description="t('Settings.LogoutDescription', '结束当前浏览器会话并返回登录页')"
    >
      <button class="ui-control ui-button" @click="handleLogout">{{ t('Common.Logout', '退出登录') }}</button>
    </SettingItem>
  </SettingSection>

  <DialogOverlay v-if="showChangePasswordDialog" class="dialog-overlay" @click.self="closeChangePasswordDialog">
    <div class="dialog">
      <div class="dialog-header">
        <h3 class="dialog-title">{{ t('Settings.ChangePassword', '修改密码') }}</h3>
      </div>
      <div class="dialog-content">
        <div class="form-group">
          <input v-model="changePasswordForm.currentPassword" type="password" class="ui-control ui-input" :placeholder="t('Settings.CurrentPasswordPlaceholder', '请输入当前密码')" />
        </div>
        <div class="form-group">
          <input v-model="changePasswordForm.newPassword" type="password" class="ui-control ui-input" :placeholder="t('Settings.NewPasswordPlaceholder', '请输入新密码')" />
        </div>
        <div class="form-group">
          <input v-model="changePasswordForm.confirmPassword" type="password" class="ui-control ui-input" :placeholder="t('Settings.ConfirmPasswordPlaceholder', '请再次输入新密码')" />
        </div>
        <div v-if="changePasswordError" class="error-text">{{ changePasswordError }}</div>
      </div>
      <div class="dialog-footer-grid">
        <button class="primary" :disabled="changingPassword" @click="submitChangePassword">
          {{ changingPassword ? t('Settings.Saving', '保存中...') : t('Settings.ChangePassword', '修改密码') }}
        </button>
        <button class="transparent" :disabled="changingPassword" @click="closeChangePasswordDialog">{{ t('Common.Back', '返回') }}</button>
      </div>
    </div>
  </DialogOverlay>
</template>

<script setup lang="ts">
import DialogOverlay from '../../../components/DialogOverlay.vue';
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import SettingSection from '../../../components/SettingSection.vue';
import SettingItem from '../../../components/SettingItem.vue';
import { useI18n } from '../../../composables/useI18n';
import { useDialog } from '../../../services/dialog';
import { hasPermission, logout, logoutAll, useAuth } from '../../../services/auth';
import { useNotification } from '../../../services/notification';
import { apiFetch, resolveApiErrorMessage } from '../../../utils/api';

const { t } = useI18n();

const router = useRouter();

const auth = useAuth();

const dialogService = useDialog();

const currentUser = auth.currentUser;

const notifications = useNotification();

const canManageAccounts = computed(() => hasPermission('accounts.manage'));

const canChangeOwnPassword = computed(() => hasPermission('accounts.change-password'));

const showChangePasswordDialog = ref(false);

const changingPassword = ref(false);

const loggingOutAll = ref(false);

const changePasswordError = ref('');

const changePasswordForm = ref({
  currentPassword: '',
  newPassword: '',
  confirmPassword: ''
});

function openAccountManagement() {
  router.push({ name: 'account-settings' });
}

function closeChangePasswordDialog() {
  showChangePasswordDialog.value = false;
  changePasswordError.value = '';
  changePasswordForm.value = {
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  };
}

async function handleLogout() {
  await logout();
  router.push({ name: 'login' });
}

async function handleLogoutAll() {
  if (loggingOutAll.value) {
    return;
  }

  const confirmed = await dialogService.confirm(
    t('Settings.LogoutAllTitle', '退出所有会话'),
    t('Settings.LogoutAllConfirm', '确定要结束当前账户的所有会话吗？这会让当前浏览器以及其他已登录设备全部退出。'),
    t('Settings.LogoutAll', '退出所有会话'),
    t('Common.Cancel', '取消')
  );
  if (!confirmed) {
    return;
  }

  loggingOutAll.value = true;
  try {
    await logoutAll();
    router.push({ name: 'login' });
  } catch (error) {
    notifications.show({
      type: 'error',
      title: t('Settings.LogoutAllFailedTitle', '退出全部会话失败'),
      message: error instanceof Error ? error.message : t('Errors.LogoutAllFailed', '退出全部会话失败')
    });
  } finally {
    loggingOutAll.value = false;
  }
}

async function submitChangePassword() {
  if (!canChangeOwnPassword.value) {
    return;
  }

  changePasswordError.value = '';
  if (!changePasswordForm.value.currentPassword || !changePasswordForm.value.newPassword) {
    changePasswordError.value = t('Settings.ChangePasswordRequired', '请完整填写密码信息');
    return;
  }

  if (changePasswordForm.value.newPassword !== changePasswordForm.value.confirmPassword) {
    changePasswordError.value = t('Settings.PasswordMismatch', '两次输入的新密码不一致');
    return;
  }

  changingPassword.value = true;
  try {
    const response = await apiFetch('/api/auth/change-password', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        currentPassword: changePasswordForm.value.currentPassword,
        newPassword: changePasswordForm.value.newPassword
      })
    });
    const payload = await response.json();
    if (!response.ok) {
      throw new Error(resolveApiErrorMessage(payload, t('Settings.ChangePasswordFailed', '修改密码失败')));
    }

    notifications.show({
      type: 'success',
      title: t('Settings.ChangePasswordSuccessTitle', '密码已修改'),
      message: t('Settings.ChangePasswordSuccessMessage', '密码已更新，请重新登录。')
    });
    closeChangePasswordDialog();
    await handleLogout();
  } catch (error) {
    changePasswordError.value = error instanceof Error ? error.message : t('Settings.ChangePasswordFailed', '修改密码失败');
  } finally {
    changingPassword.value = false;
  }
}
</script>
