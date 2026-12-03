# Automations

The wake-up light fires an event for everything it does, and its sensors know the wake time of today and of the next morning. These examples use the name "Wake". [Entities, actions and events](entities-and-services.md) lists every field.

- [Coffee or music when the light starts](#coffee-or-music-when-the-light-starts)
- [Heat the bathroom before you get up](#heat-the-bathroom-before-you-get-up)
- [A remote by the bed](#a-remote-by-the-bed)
- [A notification when a morning is skipped](#a-notification-when-a-morning-is-skipped)
- [Skip tomorrow from a button](#skip-tomorrow-from-a-button)
- [Your own lights on the steps](#your-own-lights-on-the-steps)
- [Blinds open at the end of the ramp](#blinds-open-at-the-end-of-the-ramp)

With more than one wake-up light, add `event_data: {name: Wake}` under an event trigger to listen to one of them.

In [trial mode](settings.md#trial-mode) every event has `dry_run: true`. An automation that should only run on a real morning needs the condition from the first example.

## Coffee or music when the light starts

```yaml
triggers:
  - trigger: event
    event_type: life_dashboard_wake_started
conditions:
  - condition: template
    value_template: "{{ not trigger.event.data.dry_run }}"
actions:
  - action: switch.turn_on
    target:
      entity_id: switch.coffee_machine
  - action: media_player.play_media
    target:
      entity_id: media_player.bedroom
    data:
      media_content_id: media-source://radio_browser/your-station
      media_content_type: music
```

## Heat the bathroom before you get up

A time trigger on `sensor.wake_today` follows every change of the day, and does nothing on a day without a wake-up:

```yaml
triggers:
  - trigger: time
    at:
      entity_id: sensor.wake_today
      offset: "-00:30:00"
actions:
  - action: climate.set_temperature
    target:
      entity_id: climate.bathroom
    data:
      temperature: 21
```

## A remote by the bed

A short press snoozes, a long press stops. The [notification on your phone](notifications.md) has the same buttons without an automation. The names of the presses differ per remote; the entity's attributes show yours.

```yaml
triggers:
  - trigger: state
    entity_id: event.bedside_remote
    not_from: unavailable
actions:
  - choose:
      - conditions: "{{ trigger.to_state.attributes.event_type == 'short_press' }}"
        sequence:
          - action: life_dashboard_wake.snooze
      - conditions: "{{ trigger.to_state.attributes.event_type == 'long_press' }}"
        sequence:
          - action: life_dashboard_wake.stop
```

## A notification when a morning is skipped

```yaml
triggers:
  - trigger: event
    event_type: life_dashboard_wake_skipped
actions:
  - action: notify.mobile_app_your_phone
    data:
      message: >
        {{ trigger.event.data.name }} stayed off:
        {{ {'away': 'nobody was home', 'blocked': 'something held it back',
            'light_on': 'a light was already on', 'calendar': 'a day off in the calendar'}
           [trigger.event.data.reason] }}.
```

## Skip tomorrow from a button

A second button, by the door, that skips the next morning, and takes it back with a double press. On a dashboard `switch.wake_skip_next` does the same, and by voice "skip the next alarm", see [Assist and voice](assist.md).

```yaml
triggers:
  - trigger: state
    entity_id: event.door_button
    not_from: unavailable
actions:
  - choose:
      - conditions: "{{ trigger.to_state.attributes.event_type == 'short_press' }}"
        sequence:
          - action: life_dashboard_wake.skip_next
      - conditions: "{{ trigger.to_state.attributes.event_type == 'double_press' }}"
        sequence:
          - action: life_dashboard_wake.unskip_next
```

## Your own lights on the steps

For color lights or a light strip the integration can't drive well, switch **Send the lights their steps** off under [Configure](settings.md#driving-the-lights-yourself) and follow each step yourself:

```yaml
triggers:
  - trigger: event
    event_type: life_dashboard_wake_step
actions:
  - action: light.turn_on
    target:
      entity_id: light.bedroom_strip
    data:
      brightness_pct: "{{ trigger.event.data.brightness }}"
      color_temp_kelvin: "{{ trigger.event.data.kelvin }}"
      transition: 10
```

## Blinds open at the end of the ramp

The last step has `progress: 1`:

```yaml
triggers:
  - trigger: event
    event_type: life_dashboard_wake_step
conditions:
  - condition: template
    value_template: "{{ trigger.event.data.progress == 1 and not trigger.event.data.dry_run }}"
actions:
  - action: cover.open_cover
    target:
      entity_id: cover.bedroom_blinds
```
