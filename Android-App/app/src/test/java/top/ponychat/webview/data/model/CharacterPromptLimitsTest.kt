package top.ponychat.webview.data.model

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class CharacterPromptLimitsTest {

    @Test
    fun userCreatedCharacterUses2000Limit() {
        val userChar = Character(
            id = "u1",
            name = "自建角色",
            owner = "alice",
            ownerRaw = "alice"
        )
        assertFalse(userChar.isCertifiedCharacter("alice"))
        assertEquals(2000, userChar.promptCharLimit("alice"))
        assertEquals(2000, CharacterPromptLimits.limitForUsername("alice"))
    }

    @Test
    fun certifiedAndSystemCharactersUse3000Limit() {
        val systemOwned = Character(id = "twilight_sparkle", name = "紫悦", owner = "System")
        val officialSource = Character(id = "sys_1", name = "官方源", isOfficialSource = true)
        val officialRef = Character(id = "twilight_sparkle__u_2", name = "紫悦", isOfficialReference = true, officialSourceId = "twilight_sparkle")
        val certifiedHall = Character(id = "hall_1", name = "认证角色", isCertified = true)

        assertTrue(systemOwned.isCertifiedCharacter("alice"))
        assertEquals(3000, systemOwned.promptCharLimit("alice"))
        assertEquals(3000, officialSource.promptCharLimit("alice"))
        assertEquals(3000, officialRef.promptCharLimit("alice"))
        assertEquals(3000, certifiedHall.promptCharLimit("alice"))

        val newBySystem = Character(id = "new_sys", name = "系统新角色")
        assertTrue(newBySystem.isCertifiedCharacter("System"))
        assertEquals(3000, newBySystem.promptCharLimit("system"))
        assertEquals(3000, CharacterPromptLimits.limitForUsername("System"))
    }
}
