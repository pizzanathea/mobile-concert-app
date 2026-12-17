import { X } from 'lucide-react-native';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';

export function SiteFooter() {
  const [termsOpen, setTermsOpen] = useState(false);

  return (
    <>
      <View className="w-full border-t border-white/10 bg-[#050504] px-5 py-3">
        <View className="min-h-8 w-full max-w-[870px] flex-row flex-wrap items-center justify-between gap-x-6 gap-y-3 self-center">
          <View className="flex-row flex-wrap items-center gap-x-4 gap-y-1">
            <Text
              className="text-[18px] font-black leading-6 tracking-[-0.7px] text-[#FBBF24]"
              style={{ fontFamily: 'Arial' }}>
              ZFEST
            </Text>
            <Text
              className="text-[10px] leading-4 text-[#A1A1AA]"
              style={{ fontFamily: 'Arial' }}>
              © 2026 Z Fest. All Rights Reserved.
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            hitSlop={8}
            onPress={() => setTermsOpen(true)}
            className="active:opacity-75">
            <Text
              className="text-[10px] leading-4 text-[#FBBF24] underline"
              style={{ fontFamily: 'Arial' }}>
              Terms and Conditions
            </Text>
          </Pressable>
        </View>
      </View>

      <Modal
        animationType="fade"
        onRequestClose={() => setTermsOpen(false)}
        transparent
        visible={termsOpen}>
        <View className="flex-1 items-center justify-center bg-black/80 px-5">
          <View className="max-h-[82%] w-full max-w-[440px] overflow-hidden rounded-2xl border border-[#2A2A2A] bg-[#141414]">
            <View className="flex-row items-center justify-between border-b border-white/10 px-5 py-4">
              <View>
                <Text className="font-mono text-[9px] font-bold uppercase tracking-[2px] text-[#FBBF24]">
                  Z FEST OFFICIAL
                </Text>
                <Text className="mt-0.5 text-[16px] font-black text-white">
                  Terms &amp; Privacy Policy
                </Text>
              </View>
              <Pressable
                accessibilityLabel="Close terms"
                hitSlop={10}
                onPress={() => setTermsOpen(false)}
                className="p-1.5">
                <X color="#A1A1AA" size={18} />
              </Pressable>
            </View>

            <ScrollView className="px-5 py-4" showsVerticalScrollIndicator={false}>
              <View className="gap-4 pb-2">
                <View>
                  <Text className="text-[12px] font-bold text-white">1. Ticketing &amp; Seat Hold</Text>
                  <Text className="mt-1 text-[12px] leading-[18px] text-[#A1A1AA]">
                    Selected stadium seats are reserved temporarily for 15 minutes while you complete payment. Unpaid orders expire automatically and release seats back to public inventory.
                  </Text>
                </View>

                <View>
                  <Text className="text-[12px] font-bold text-white">2. Payments &amp; Verification</Text>
                  <Text className="mt-1 text-[12px] leading-[18px] text-[#A1A1AA]">
                    Payments via Midtrans are confirmed automatically upon settlement. Manual QRIS uploads are verified by Z FEST gate administrators before digital passes are activated.
                  </Text>
                </View>

                <View>
                  <Text className="text-[12px] font-bold text-white">3. Digital QR Entry Pass</Text>
                  <Text className="mt-1 text-[12px] leading-[18px] text-[#A1A1AA]">
                    Each ticket QR code is unique and valid for a single stadium check-in. Keep your QR code private until scanned by official staff at the gate.
                  </Text>
                </View>

                <View>
                  <Text className="text-[12px] font-bold text-white">4. Account &amp; Data Privacy</Text>
                  <Text className="mt-1 text-[12px] leading-[18px] text-[#A1A1AA]">
                    We store your name, email, favorites, orders, and passes solely to operate Z FEST ticketing and event entry. You may update your profile details or sign out at any time.
                  </Text>
                </View>
              </View>
            </ScrollView>

            <View className="border-t border-white/10 px-5 py-3.5">
              <Pressable
                onPress={() => setTermsOpen(false)}
                className="h-11 items-center justify-center rounded-lg bg-[#FBBF24] active:opacity-85">
                <Text className="text-[12px] font-black tracking-[1.2px] text-[#080706]">
                  I UNDERSTAND
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}
