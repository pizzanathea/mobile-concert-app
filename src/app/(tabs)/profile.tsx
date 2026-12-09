import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  KeyRound,
  LogOut,
  Mail,
  Pencil,
  Receipt,
  Shield,
  Ticket,
  User,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ApiError, ApiNetworkError } from '@/hooks/services/api';
import {
  changePassword,
  fetchCurrentUser,
  getCachedUser,
  isSignedIn,
  signOut,
  updateProfile,
  type AuthUser,
} from '@/services/auth';

export default function ProfileTabScreen() {
  const insets = useSafeAreaInsets();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(false);

  const [editOpen, setEditOpen] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);

  const [passwordOpen, setPasswordOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  useEffect(() => {
    const cached = getCachedUser();
    setUser(cached);
    if (cached) {
      setNameInput(cached.name);
      setEmailInput(cached.email);
    }
    if (!isSignedIn()) return;
    setLoading(true);
    void fetchCurrentUser()
      .then((fresh) => {
        setUser(fresh);
        setNameInput(fresh.name);
        setEmailInput(fresh.email);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  async function handleSaveProfile() {
    const cleanName = nameInput.trim();
    const cleanEmail = emailInput.trim();
    if (!cleanName || !cleanEmail) {
      setProfileError('Nama dan email wajib diisi.');
      return;
    }
    setProfileBusy(true);
    setProfileError(null);
    setProfileSuccess(null);
    try {
      const updated = await updateProfile({ name: cleanName, email: cleanEmail });
      setUser(updated);
      setNameInput(updated.name);
      setEmailInput(updated.email);
      setProfileSuccess('Profil berhasil diperbarui.');
    } catch (error) {
      if (error instanceof ApiNetworkError) {
        setProfileError('Tidak dapat terhubung ke server backend.');
      } else if (error instanceof ApiError) {
        setProfileError(error.message);
      } else {
        setProfileError('Gagal memperbarui profil.');
      }
    } finally {
      setProfileBusy(false);
    }
  }

  async function handleChangePassword() {
    if (!currentPassword || !newPassword) {
      setPasswordError('Password lama dan password baru wajib diisi.');
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError('Password baru minimal 8 karakter.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Konfirmasi password baru tidak cocok.');
      return;
    }
    setPasswordBusy(true);
    setPasswordError(null);
    setPasswordSuccess(null);
    try {
      await changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordSuccess('Password berhasil diganti.');
    } catch (error) {
      if (error instanceof ApiNetworkError) {
        setPasswordError('Tidak dapat terhubung ke server backend.');
      } else if (error instanceof ApiError) {
        setPasswordError(error.message);
      } else {
        setPasswordError('Gagal mengganti password.');
      }
    } finally {
      setPasswordBusy(false);
    }
  }

  function handleLogout() {
    signOut();
    router.replace('/(auth)/login');
  }

  return (
    <SafeAreaView className="flex-1 bg-[#0B0B0B]" edges={['top', 'left', 'right']}>
      <StatusBar style="light" />
      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          alignItems: 'center',
          paddingHorizontal: 20,
          paddingTop: 16,
          paddingBottom: Math.max(insets.bottom + 104, 120),
        }}
        keyboardShouldPersistTaps="always"
        showsVerticalScrollIndicator={false}>
        <View className="w-full max-w-[640px]">
          <View className="mb-7 flex-row items-center justify-between">
            <View className="flex-row items-center">
              <View className="mr-2 h-7 w-7 items-center justify-center rounded-full bg-[#FBBF24]">
                <Text className="text-[15px] font-black text-[#0B0B0B]">Z</Text>
              </View>
              <Text className="text-[17px] font-black tracking-[1.5px] text-white">FEST</Text>
              <View className="ml-3 h-4 w-px bg-[#343434]" />
              <Text className="ml-3 text-[10px] font-bold tracking-[2px] text-[#A1A1AA]">
                ACCOUNT
              </Text>
            </View>
          </View>

          <View className="mb-6">
            <Text className="text-[10px] font-bold tracking-[2.5px] text-[#FBBF24]">MEMBER</Text>
            <Text className="mt-1 text-[28px] font-black tracking-[-0.8px] text-white">
              PROFILE
            </Text>
          </View>

          <Animated.View entering={FadeInDown.duration(360)}>
            {loading && !user ? (
              <View className="items-center rounded-2xl border border-[#282828] bg-[#171717] py-10">
                <ActivityIndicator color="#FBBF24" />
              </View>
            ) : user ? (
              <View className="rounded-2xl border border-[#282828] bg-[#171717] p-5">
                <View className="flex-row items-center">
                  <View className="h-14 w-14 items-center justify-center rounded-full border border-[#FBBF24]/40 bg-[#FBBF24]/15">
                    <User color="#FBBF24" size={24} />
                  </View>
                  <View className="ml-4 flex-1">
                    <Text className="text-[19px] font-black text-white">{user.name}</Text>
                    <View className="mt-1 flex-row items-center">
                      <Mail color="#A1A1AA" size={12} />
                      <Text className="ml-1.5 text-[12px] text-[#A1A1AA]">{user.email}</Text>
                    </View>
                  </View>
                </View>

                <View className="mt-4 flex-row items-center justify-between border-t border-[#262626] pt-3.5">
                  <View className="flex-row items-center">
                    <Shield color="#FBBF24" size={14} />
                    <Text className="ml-1.5 text-[11px] font-bold uppercase tracking-[1.5px] text-[#FBBF24]">
                      {user.role} ACCOUNT
                    </Text>
                  </View>
                  <Text className="font-mono text-[11px] text-[#71717A]">ID #{user.id}</Text>
                </View>
              </View>
            ) : (
              <View className="rounded-2xl border border-[#282828] bg-[#171717] p-5">
                <Text className="text-[14px] font-semibold text-white">You are not signed in</Text>
                <Text className="mt-1 text-[12px] text-[#A1A1AA]">
                  Sign in to book concert passes and view your tickets.
                </Text>
                <Pressable
                  className="mt-4 h-[46px] items-center justify-center rounded-xl bg-[#FBBF24]"
                  onPress={() => router.replace('/(auth)/login')}>
                  <Text className="text-[12px] font-extrabold tracking-[1px] text-[#0B0B0B]">
                    SIGN IN
                  </Text>
                </Pressable>
              </View>
            )}

            {user ? (
              <View className="mt-5 gap-3">
                {/* Edit Profile */}
                <View className="overflow-hidden rounded-2xl border border-[#282828] bg-[#171717]">
                  <Pressable
                    className="flex-row items-center p-4"
                    onPress={() => {
                      setEditOpen((v) => !v);
                      setProfileError(null);
                      setProfileSuccess(null);
                    }}>
                    <View className="h-10 w-10 items-center justify-center rounded-xl bg-[#242424]">
                      <Pencil color="#FBBF24" size={17} />
                    </View>
                    <View className="ml-3.5 flex-1">
                      <Text className="text-[14px] font-bold text-white">Edit Profile</Text>
                      <Text className="text-[11px] text-[#A1A1AA]">Ubah nama lengkap &amp; email</Text>
                    </View>
                    {editOpen ? (
                      <ChevronUp color="#FBBF24" size={18} />
                    ) : (
                      <ChevronDown color="#71717A" size={18} />
                    )}
                  </Pressable>

                  {editOpen ? (
                    <View className="gap-3 border-t border-[#262626] p-4">
                      {profileError ? (
                        <View className="rounded-xl border border-[#7F1D1D] bg-[#241111] p-3">
                          <Text className="text-[12px] text-[#FCA5A5]">{profileError}</Text>
                        </View>
                      ) : null}
                      {profileSuccess ? (
                        <View className="rounded-xl border border-[#14532D] bg-[#0F2418] p-3">
                          <Text className="text-[12px] text-[#86EFAC]">{profileSuccess}</Text>
                        </View>
                      ) : null}

                      <View>
                        <Text className="mb-1.5 text-[10px] font-bold tracking-[1.5px] text-[#A1A1AA]">
                          FULL NAME
                        </Text>
                        <TextInput
                          className="h-12 rounded-xl border border-[#303030] bg-[#101010] px-3.5 text-[14px] text-white"
                          onChangeText={setNameInput}
                          placeholder="Full name"
                          placeholderTextColor="#71717A"
                          value={nameInput}
                        />
                      </View>

                      <View>
                        <Text className="mb-1.5 text-[10px] font-bold tracking-[1.5px] text-[#A1A1AA]">
                          EMAIL ADDRESS
                        </Text>
                        <TextInput
                          autoCapitalize="none"
                          autoCorrect={false}
                          className="h-12 rounded-xl border border-[#303030] bg-[#101010] px-3.5 text-[14px] text-white"
                          keyboardType="email-address"
                          onChangeText={setEmailInput}
                          placeholder="you@example.com"
                          placeholderTextColor="#71717A"
                          value={emailInput}
                        />
                      </View>

                      <Pressable
                        disabled={profileBusy}
                        className="mt-1 h-12 items-center justify-center rounded-xl bg-[#FBBF24]"
                        onPress={() => void handleSaveProfile()}>
                        {profileBusy ? (
                          <ActivityIndicator color="#0B0B0B" />
                        ) : (
                          <Text className="text-[12px] font-extrabold tracking-[1px] text-[#0B0B0B]">
                            SAVE CHANGES
                          </Text>
                        )}
                      </Pressable>
                    </View>
                  ) : null}
                </View>

                {/* Change Password */}
                <View className="overflow-hidden rounded-2xl border border-[#282828] bg-[#171717]">
                  <Pressable
                    className="flex-row items-center p-4"
                    onPress={() => {
                      setPasswordOpen((v) => !v);
                      setPasswordError(null);
                      setPasswordSuccess(null);
                    }}>
                    <View className="h-10 w-10 items-center justify-center rounded-xl bg-[#242424]">
                      <KeyRound color="#FBBF24" size={17} />
                    </View>
                    <View className="ml-3.5 flex-1">
                      <Text className="text-[14px] font-bold text-white">Change Password</Text>
                      <Text className="text-[11px] text-[#A1A1AA]">Perbarui kata sandi akun</Text>
                    </View>
                    {passwordOpen ? (
                      <ChevronUp color="#FBBF24" size={18} />
                    ) : (
                      <ChevronDown color="#71717A" size={18} />
                    )}
                  </Pressable>

                  {passwordOpen ? (
                    <View className="gap-3 border-t border-[#262626] p-4">
                      {passwordError ? (
                        <View className="rounded-xl border border-[#7F1D1D] bg-[#241111] p-3">
                          <Text className="text-[12px] text-[#FCA5A5]">{passwordError}</Text>
                        </View>
                      ) : null}
                      {passwordSuccess ? (
                        <View className="rounded-xl border border-[#14532D] bg-[#0F2418] p-3">
                          <Text className="text-[12px] text-[#86EFAC]">{passwordSuccess}</Text>
                        </View>
                      ) : null}

                      <View>
                        <Text className="mb-1.5 text-[10px] font-bold tracking-[1.5px] text-[#A1A1AA]">
                          CURRENT PASSWORD
                        </Text>
                        <TextInput
                          autoCapitalize="none"
                          autoCorrect={false}
                          className="h-12 rounded-xl border border-[#303030] bg-[#101010] px-3.5 text-[14px] text-white"
                          onChangeText={setCurrentPassword}
                          placeholder="••••••••"
                          placeholderTextColor="#71717A"
                          secureTextEntry
                          value={currentPassword}
                        />
                      </View>

                      <View>
                        <Text className="mb-1.5 text-[10px] font-bold tracking-[1.5px] text-[#A1A1AA]">
                          NEW PASSWORD
                        </Text>
                        <TextInput
                          autoCapitalize="none"
                          autoCorrect={false}
                          className="h-12 rounded-xl border border-[#303030] bg-[#101010] px-3.5 text-[14px] text-white"
                          onChangeText={setNewPassword}
                          placeholder="Min. 8 karakter"
                          placeholderTextColor="#71717A"
                          secureTextEntry
                          value={newPassword}
                        />
                      </View>

                      <View>
                        <Text className="mb-1.5 text-[10px] font-bold tracking-[1.5px] text-[#A1A1AA]">
                          CONFIRM NEW PASSWORD
                        </Text>
                        <TextInput
                          autoCapitalize="none"
                          autoCorrect={false}
                          className="h-12 rounded-xl border border-[#303030] bg-[#101010] px-3.5 text-[14px] text-white"
                          onChangeText={setConfirmPassword}
                          placeholder="Ulangi password baru"
                          placeholderTextColor="#71717A"
                          secureTextEntry
                          value={confirmPassword}
                        />
                      </View>

                      <Pressable
                        disabled={passwordBusy}
                        className="mt-1 h-12 items-center justify-center rounded-xl bg-[#FBBF24]"
                        onPress={() => void handleChangePassword()}>
                        {passwordBusy ? (
                          <ActivityIndicator color="#0B0B0B" />
                        ) : (
                          <Text className="text-[12px] font-extrabold tracking-[1px] text-[#0B0B0B]">
                            UPDATE PASSWORD
                          </Text>
                        )}
                      </Pressable>
                    </View>
                  ) : null}
                </View>
              </View>
            ) : null}

            <View className="mt-5 gap-3">
              <Pressable
                className="flex-row items-center rounded-2xl border border-[#282828] bg-[#171717] p-4"
                onPress={() => router.push('/orders')}>
                <View className="h-10 w-10 items-center justify-center rounded-xl bg-[#242424]">
                  <Receipt color="#FBBF24" size={18} />
                </View>
                <View className="ml-3.5 flex-1">
                  <Text className="text-[14px] font-bold text-white">Order History</Text>
                  <Text className="text-[11px] text-[#A1A1AA]">View orders &amp; payment status</Text>
                </View>
                <ArrowRight color="#71717A" size={16} />
              </Pressable>

              <Pressable
                className="flex-row items-center rounded-2xl border border-[#282828] bg-[#171717] p-4"
                onPress={() => router.push('/(tabs)/tickets')}>
                <View className="h-10 w-10 items-center justify-center rounded-xl bg-[#242424]">
                  <Ticket color="#FBBF24" size={18} />
                </View>
                <View className="ml-3.5 flex-1">
                  <Text className="text-[14px] font-bold text-white">My E-Tickets</Text>
                  <Text className="text-[11px] text-[#A1A1AA]">Open QR passes for entry</Text>
                </View>
                <ArrowRight color="#71717A" size={16} />
              </Pressable>
            </View>

            {user ? (
              <Pressable
                className="mt-7 h-[50px] flex-row items-center justify-center rounded-xl border border-[#7F1D1D] bg-[#241111]"
                onPress={handleLogout}>
                <LogOut color="#FCA5A5" size={17} />
                <Text className="ml-2 text-[12px] font-extrabold tracking-[1px] text-[#FCA5A5]">
                  SIGN OUT
                </Text>
              </Pressable>
            ) : null}
          </Animated.View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
