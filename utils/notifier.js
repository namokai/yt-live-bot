const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

function buildVideoNotification({
  color,
  title,
  url,
  thumbnail,
  authorName,
  authorIcon,
  description,
  timestamp,
  footerText,
  buttonLabel,
}) {
  const embed = new EmbedBuilder()
    .setColor(color)
    .setTitle(title)
    .setURL(url)
    .setAuthor({ name: authorName, iconURL: authorIcon })
    .setThumbnail(thumbnail)
    .setDescription(description)
    .setTimestamp(timestamp)
    .setFooter({ text: footerText });

  const button = new ButtonBuilder()
    .setLabel(buttonLabel)
    .setStyle(ButtonStyle.Link)
    .setURL(url);

  const row = new ActionRowBuilder().addComponents(button);

  return { embeds: [embed], components: [row] };
}

module.exports = { buildVideoNotification };
